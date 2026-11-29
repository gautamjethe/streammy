<?php

namespace Tests\Feature;

use App\Models\Channel;
use App\Models\Stream;
use App\Models\StreamKey;
use App\Models\User;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\URL;
use Tests\TestCase;

class EmailVerificationTest extends TestCase
{
    use RefreshDatabase;

    private function registerPayload(array $overrides = []): array
    {
        return array_merge([
            'name' => 'New Streamer',
            'username' => 'newstreamer',
            'email' => 'new@example.com',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ], $overrides);
    }

    public function test_signup_creates_unverified_user_and_sends_verification_email(): void
    {
        Notification::fake();

        $this->post('/register', $this->registerPayload())
            ->assertRedirect(route('verification.notice'));

        $user = User::where('email', 'new@example.com')->first();
        $this->assertNotNull($user);
        $this->assertNull($user->email_verified_at);
        $this->assertNotNull($user->channel);
        Notification::assertSentTo($user, VerifyEmail::class);
        $this->assertAuthenticatedAs($user);
    }

    public function test_signup_still_succeeds_when_the_mail_server_fails(): void
    {
        // Simulate a broken SMTP server
        config(['mail.default' => 'smtp', 'mail.mailers.smtp.host' => '127.0.0.1', 'mail.mailers.smtp.port' => 1]);

        $this->post('/register', $this->registerPayload())
            ->assertRedirect(route('verification.notice'))
            ->assertSessionHas('error');

        $this->assertDatabaseHas('users', ['email' => 'new@example.com']);
    }

    public function test_unverified_user_is_sent_to_the_verification_page_from_the_dashboard(): void
    {
        $user = User::factory()->unverified()->create(['role' => 'streamer']);
        Channel::create(['user_id' => $user->id, 'name' => $user->name, 'slug' => $user->username]);

        $this->actingAs($user)->get('/dashboard')->assertRedirect(route('verification.notice'));
        $this->actingAs($user)->get('/dashboard/create-stream')->assertRedirect(route('verification.notice'));
        $this->actingAs($user)->get('/email/verify')->assertOk();
    }

    public function test_signed_link_verifies_the_email(): void
    {
        $user = User::factory()->unverified()->create(['role' => 'streamer']);
        Channel::create(['user_id' => $user->id, 'name' => $user->name, 'slug' => $user->username]);

        $url = URL::temporarySignedRoute('verification.verify', now()->addMinutes(60), [
            'id' => $user->id,
            'hash' => sha1($user->getEmailForVerification()),
        ]);

        $this->actingAs($user)->get($url)->assertRedirect(route('dashboard.overview'));
        $this->assertNotNull($user->fresh()->email_verified_at);
        $this->actingAs($user->fresh())->get('/dashboard')->assertOk();
    }

    private function signedVerifyUrl(User $user): string
    {
        return URL::temporarySignedRoute('verification.verify', now()->addMinutes(60), [
            'id' => $user->id,
            'hash' => sha1($user->getEmailForVerification()),
        ]);
    }

    public function test_verify_link_works_when_logged_out(): void
    {
        $user = User::factory()->unverified()->create();

        $this->get($this->signedVerifyUrl($user))->assertRedirect(route('login'));

        $this->assertNotNull($user->fresh()->email_verified_at);
    }

    public function test_verify_link_verifies_the_link_owner_even_when_another_account_is_logged_in(): void
    {
        $owner = User::factory()->unverified()->create();
        $other = User::factory()->create(['role' => 'admin']);

        $this->actingAs($other)->get($this->signedVerifyUrl($owner))
            ->assertRedirect(route('login'))
            ->assertSessionHas('success');

        $this->assertNotNull($owner->fresh()->email_verified_at);
        $this->assertGuest();
        // The account that happened to be logged in is not touched by someone else's link
        $this->assertEquals($other->email_verified_at?->timestamp, $other->fresh()->email_verified_at?->timestamp);
    }

    public function test_verify_link_is_rejected_after_the_email_address_changes(): void
    {
        $user = User::factory()->unverified()->create(['email' => 'old@example.com']);
        $url = $this->signedVerifyUrl($user);

        $user->update(['email' => 'new@example.com']);

        $this->get($url)->assertForbidden();
        $this->assertNull($user->fresh()->email_verified_at);
    }

    public function test_verification_link_with_wrong_hash_or_unsigned_is_rejected(): void
    {
        $user = User::factory()->unverified()->create();

        $badHash = URL::temporarySignedRoute('verification.verify', now()->addMinutes(60), [
            'id' => $user->id,
            'hash' => sha1('someone-else@example.com'),
        ]);
        $this->actingAs($user)->get($badHash)->assertForbidden();

        $this->actingAs($user)->get("/email/verify/{$user->id}/" . sha1($user->email))->assertForbidden();
        $this->assertNull($user->fresh()->email_verified_at);
    }

    public function test_verification_email_can_be_resent(): void
    {
        Notification::fake();
        $user = User::factory()->unverified()->create();

        $this->actingAs($user)->post('/email/verification-notification')->assertSessionHas('success');

        Notification::assertSentTo($user, VerifyEmail::class);
    }

    public function test_unverified_user_cannot_chat_or_publish(): void
    {
        $user = User::factory()->unverified()->create(['username' => 'unverified_user', 'role' => 'streamer']);
        $channel = Channel::create(['user_id' => $user->id, 'name' => 'Unverified', 'slug' => 'unverified_user']);
        $rawKey = StreamKey::generateForChannel($channel);
        $stream = Stream::create(['channel_id' => $channel->id, 'title' => 'Live', 'is_live' => true, 'visibility' => 'public']);

        $this->actingAs($user)
            ->postJson("/api/streams/{$stream->id}/messages", ['message' => 'hello'])
            ->assertStatus(403);

        $this->postJson('/api/mediamtx/auth', [
            'action' => 'publish',
            'path' => 'unverified_user_1080',
            'password' => $rawKey,
            'protocol' => 'rtmp',
            'ip' => '127.0.0.1',
        ])->assertStatus(403);

        // Once verified, publishing works
        $user->markEmailAsVerified();
        $this->postJson('/api/mediamtx/auth', [
            'action' => 'publish',
            'path' => 'unverified_user_1080',
            'password' => $rawKey,
            'protocol' => 'rtmp',
            'ip' => '127.0.0.1',
        ])->assertStatus(200);
    }
}
