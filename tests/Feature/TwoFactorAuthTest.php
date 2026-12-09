<?php

namespace Tests\Feature;

use App\Models\Channel;
use App\Models\PlatformSetting;
use App\Models\StreamKey;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Notification;
use PragmaRX\Google2FA\Google2FA;
use Tests\TestCase;

class TwoFactorAuthTest extends TestCase
{
    use RefreshDatabase;

    private function currentCode(string $secret): string
    {
        return (new Google2FA)->getCurrentOtp($secret);
    }

    /** Turn 2FA on through the real endpoints; returns [user, plain recovery codes]. */
    private function userWithTwoFactor(array $attributes = []): array
    {
        $user = User::factory()->create(['password' => Hash::make('secret-pass')] + $attributes);

        $secret = $this->actingAs($user)->postJson('/profile/two-factor', ['password' => 'secret-pass'])
            ->assertOk()->json('secret');
        $codes = $this->actingAs($user)->postJson('/profile/two-factor/confirm', ['code' => $this->currentCode($secret)])
            ->assertOk()->json('recovery_codes');

        Cache::flush(); // forget the "last used code" so the next step can log in with a fresh code
        auth()->logout();

        return [$user->fresh(), $codes];
    }

    public function test_setup_needs_the_password_and_a_working_code(): void
    {
        $user = User::factory()->create(['password' => Hash::make('secret-pass')]);

        $this->actingAs($user)->postJson('/profile/two-factor', ['password' => 'wrong'])->assertStatus(403);

        $response = $this->actingAs($user)->postJson('/profile/two-factor', ['password' => 'secret-pass'])->assertOk();
        $this->assertStringContainsString('<svg', $response->json('qr_svg'));
        $this->assertFalse($user->fresh()->hasTwoFactorEnabled(), 'not active before the code is confirmed');

        $this->actingAs($user)->postJson('/profile/two-factor/confirm', ['code' => '000000'])->assertStatus(422);

        $codes = $this->actingAs($user)->postJson('/profile/two-factor/confirm', [
            'code' => $this->currentCode($response->json('secret')),
        ])->assertOk()->json('recovery_codes');

        $this->assertCount(8, $codes);
        $user->refresh();
        $this->assertTrue($user->hasTwoFactorEnabled());
        // Recovery codes are never stored in plain text
        $this->assertNotContains($codes[0], $user->two_factor_recovery_codes);
        // The secret never reaches the frontend
        $this->assertArrayNotHasKey('two_factor_secret', $user->toArray());
        $this->assertTrue($user->toArray()['two_factor_enabled']);
    }

    public function test_login_asks_for_the_code_after_the_password(): void
    {
        [$user] = $this->userWithTwoFactor();

        $this->post('/login', ['email' => $user->email, 'password' => 'secret-pass'])
            ->assertRedirect('/two-factor-challenge');
        $this->assertGuest();

        $this->post('/two-factor-challenge', ['code' => '123456'])->assertSessionHasErrors('code');
        $this->assertGuest();

        $this->post('/two-factor-challenge', ['code' => $this->currentCode($user->two_factor_secret)])
            ->assertRedirect(route('home'));
        $this->assertAuthenticatedAs($user);
    }

    public function test_a_code_cannot_be_used_twice(): void
    {
        [$user] = $this->userWithTwoFactor();
        $code = $this->currentCode($user->two_factor_secret);

        $this->post('/login', ['email' => $user->email, 'password' => 'secret-pass']);
        $this->post('/two-factor-challenge', ['code' => $code]);
        $this->assertAuthenticatedAs($user);

        $this->post('/logout');
        $this->post('/login', ['email' => $user->email, 'password' => 'secret-pass']);
        $this->post('/two-factor-challenge', ['code' => $code])->assertSessionHasErrors('code');
        $this->assertGuest();
    }

    public function test_recovery_code_works_once(): void
    {
        [$user, $codes] = $this->userWithTwoFactor();

        $this->post('/login', ['email' => $user->email, 'password' => 'secret-pass']);
        $this->post('/two-factor-challenge', ['recovery_code' => strtoupper($codes[0])]);
        $this->assertAuthenticatedAs($user);
        $this->assertCount(7, $user->fresh()->two_factor_recovery_codes);

        $this->post('/logout');
        $this->post('/login', ['email' => $user->email, 'password' => 'secret-pass']);
        $this->post('/two-factor-challenge', ['recovery_code' => $codes[0]])->assertSessionHasErrors('recovery_code');
        $this->assertGuest();
    }

    public function test_wrong_password_never_reaches_the_code_step(): void
    {
        [$user] = $this->userWithTwoFactor();

        $this->post('/login', ['email' => $user->email, 'password' => 'nope'])->assertSessionHasErrors('email');
        $this->get('/two-factor-challenge')->assertRedirect('/login');
    }

    public function test_turning_it_off_needs_password_and_code(): void
    {
        [$user] = $this->userWithTwoFactor();

        $this->actingAs($user)->deleteJson('/profile/two-factor', ['password' => 'secret-pass', 'code' => '000000'])
            ->assertStatus(422);
        $this->assertTrue($user->fresh()->hasTwoFactorEnabled());

        $this->actingAs($user)->deleteJson('/profile/two-factor', [
            'password' => 'secret-pass',
            'code' => $this->currentCode($user->two_factor_secret),
        ])->assertOk();
        $this->assertFalse($user->fresh()->hasTwoFactorEnabled());
    }

    public function test_admins_can_be_required_to_use_two_factor(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        PlatformSetting::set('require_admin_two_factor', true, 'boolean');

        $this->actingAs($admin)->get('/admin')->assertRedirect(route('profile.edit'));

        [$secureAdmin] = $this->userWithTwoFactor(['role' => 'admin']);
        $this->actingAs($secureAdmin)->get('/admin')->assertOk();
    }

    public function test_an_admin_without_two_factor_cannot_require_it(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);

        $this->actingAs($admin)->post('/admin/settings', [
            'site_name' => 'X', 'registration_enabled' => true, 'max_concurrent_streams' => 5,
            'max_recording_duration' => 60, 'default_recording_policy' => 'optional', 'max_upload_size_mb' => 5,
            'maintenance_mode' => false, 'require_admin_two_factor' => true,
        ])->assertSessionHas('error');

        $this->assertFalse((bool) PlatformSetting::get('require_admin_two_factor', false));
    }

    public function test_stream_key_reset_asks_for_the_code_and_then_is_one_click(): void
    {
        Notification::fake();
        Http::fake(['*' => Http::response(['items' => []])]);

        [$user] = $this->userWithTwoFactor(['role' => 'streamer']);
        $channel = Channel::create(['user_id' => $user->id, 'name' => 'Keys', 'slug' => 'keys']);
        StreamKey::generateForChannel($channel);

        // Password alone is not enough when 2FA is on
        $this->actingAs($user)->postJson('/dashboard/regenerate-key', ['password' => 'secret-pass'])
            ->assertStatus(403)->assertJson(['two_factor_required' => true]);

        $this->actingAs($user)->postJson('/dashboard/regenerate-key', [
            'password' => 'secret-pass',
            'code' => $this->currentCode($user->two_factor_secret),
        ])->assertOk();

        // Confirmed a moment ago: the next reset is one click
        $this->actingAs($user)->postJson('/dashboard/regenerate-key')->assertOk();

        // ...but not 20 minutes later
        $this->travel(20)->minutes();
        $this->actingAs($user)->postJson('/dashboard/regenerate-key')
            ->assertStatus(403)->assertJson(['confirmation_required' => true]);
    }
}
