<?php

namespace Tests\Feature;

use App\Models\AdEvent;
use App\Models\Channel;
use App\Models\Stream;
use App\Models\User;
use App\Services\AdSettings;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdsTest extends TestCase
{
    use RefreshDatabase;

    private const VAST = 'https://ads.example.com/vast?zone=1&t=[TIMESTAMP]';

    private function admin(): User
    {
        return User::factory()->create(['role' => 'admin']);
    }

    private function liveStream(?User $owner = null): Stream
    {
        $owner ??= User::factory()->create(['username' => 'streamer']);
        $channel = Channel::create(['user_id' => $owner->id, 'name' => 'Streamer', 'slug' => 'streamer']);

        return Stream::create([
            'channel_id' => $channel->id,
            'title' => 'Live show',
            'language' => 'en',
            'visibility' => 'public',
            'is_live' => true,
            'started_at' => now(),
        ]);
    }

    private function validSettings(array $overrides = []): array
    {
        return array_merge([
            'enabled' => true,
            'preroll_enabled' => true,
            'preroll_vast_url' => self::VAST,
            'preroll_cooldown_minutes' => 10,
            'midroll_enabled' => false,
            'midroll_vast_url' => '',
            'midroll_interval_minutes' => 15,
            'midroll_max_per_view' => 4,
            'max_ad_duration' => 30,
            'load_timeout' => 8,
            'skip_mode' => 'provider',
            'skip_after' => 5,
        ], $overrides);
    }

    private function adsProp(Stream $stream, ?User $viewer = null): mixed
    {
        $request = $viewer ? $this->actingAs($viewer) : $this;

        return $request->get('/stream/'.$stream->unique_id)->assertOk()->viewData('page')['props']['ads'];
    }

    // ---- admin settings -----------------------------------------------------------------

    public function test_ads_are_off_by_default(): void
    {
        $this->assertFalse(AdSettings::all()['enabled']);
        $this->assertNull($this->adsProp($this->liveStream()));
    }

    public function test_only_admins_can_open_or_change_the_ad_settings(): void
    {
        $viewer = User::factory()->create(['role' => 'viewer']);

        $this->get('/admin/ads')->assertRedirect();
        $this->actingAs($viewer)->get('/admin/ads')->assertForbidden();
        $this->actingAs($viewer)->post('/admin/ads', $this->validSettings())->assertForbidden();
        $this->assertFalse(AdSettings::all()['enabled']);
    }

    public function test_an_admin_can_save_the_ad_settings(): void
    {
        $this->actingAs($this->admin())
            ->post('/admin/ads', $this->validSettings(['midroll_enabled' => true, 'skip_mode' => 'always', 'skip_after' => 7]))
            ->assertSessionHasNoErrors();

        $saved = AdSettings::all();
        $this->assertTrue($saved['enabled']);
        $this->assertSame(self::VAST, $saved['preroll_vast_url']);
        $this->assertTrue($saved['midroll_enabled']);
        $this->assertSame('always', $saved['skip_mode']);
        $this->assertSame(7, $saved['skip_after']);

        $this->actingAs($this->admin())->get('/admin/ads')->assertOk()
            ->assertInertia(fn ($page) => $page->component('Admin/Ads')->where('settings.preroll_vast_url', self::VAST));
    }

    public function test_the_vast_url_must_be_https(): void
    {
        $this->actingAs($this->admin())
            ->post('/admin/ads', $this->validSettings(['preroll_vast_url' => 'http://ads.example.com/vast']))
            ->assertSessionHasErrors('preroll_vast_url');

        $this->assertFalse(AdSettings::all()['enabled']);
    }

    public function test_an_enabled_preroll_needs_a_vast_url(): void
    {
        $this->actingAs($this->admin())
            ->post('/admin/ads', $this->validSettings(['preroll_vast_url' => '']))
            ->assertSessionHasErrors('preroll_vast_url');

        // ...but the admin may save it while ads are switched off, or with pre-roll off
        $this->actingAs($this->admin())
            ->post('/admin/ads', $this->validSettings(['enabled' => false, 'preroll_vast_url' => '']))
            ->assertSessionHasNoErrors();
    }

    public function test_rules_are_range_checked(): void
    {
        $this->actingAs($this->admin())
            ->post('/admin/ads', $this->validSettings([
                'max_ad_duration' => 1,
                'load_timeout' => 500,
                'skip_mode' => 'sometimes',
                'midroll_interval_minutes' => 0,
            ]))
            ->assertSessionHasErrors(['max_ad_duration', 'load_timeout', 'skip_mode', 'midroll_interval_minutes']);
    }

    // ---- what the player receives -------------------------------------------------------

    public function test_the_player_gets_the_ad_rules_when_ads_are_enabled(): void
    {
        AdSettings::save($this->validSettings(['midroll_enabled' => true, 'midroll_vast_url' => '']));
        $stream = $this->liveStream();

        $ads = $this->adsProp($stream);

        $this->assertSame($stream->id, $ads['streamId']);
        $this->assertSame(self::VAST, $ads['preroll']['url']);
        $this->assertSame(10, $ads['preroll']['cooldownMinutes']);
        // No separate mid-roll tag: the pre-roll tag is reused
        $this->assertSame(self::VAST, $ads['midroll']['url']);
        $this->assertSame(15, $ads['midroll']['intervalMinutes']);
        $this->assertSame(30, $ads['maxDuration']);
        $this->assertSame('provider', $ads['skipMode']);
    }

    public function test_a_disabled_placement_is_not_sent(): void
    {
        AdSettings::save($this->validSettings(['preroll_enabled' => false, 'midroll_enabled' => true, 'midroll_vast_url' => 'https://ads.example.com/mid']));

        $ads = $this->adsProp($this->liveStream());

        $this->assertNull($ads['preroll']);
        $this->assertSame('https://ads.example.com/mid', $ads['midroll']['url']);
    }

    public function test_no_ads_when_every_placement_is_off_or_has_no_url(): void
    {
        AdSettings::save($this->validSettings(['preroll_enabled' => false, 'midroll_enabled' => false]));
        $this->assertNull($this->adsProp($this->liveStream()));
    }

    public function test_the_channel_owner_never_gets_ads_on_their_own_stream(): void
    {
        AdSettings::save($this->validSettings());
        $owner = User::factory()->create(['username' => 'streamer']);
        $stream = $this->liveStream($owner);

        $this->assertNull($this->adsProp($stream, $owner));
        $this->assertNotNull($this->adsProp($stream, User::factory()->create()));
    }

    public function test_an_ended_stream_gets_no_ads(): void
    {
        AdSettings::save($this->validSettings());
        $stream = $this->liveStream();
        $stream->update(['is_live' => false, 'ended_at' => now()]);

        $this->assertNull($this->adsProp($stream));
    }

    // ---- analytics ----------------------------------------------------------------------

    public function test_the_player_can_report_ad_events(): void
    {
        $stream = $this->liveStream();

        $this->postJson('/api/ads/event', [
            'event' => 'error', 'placement' => 'preroll', 'stream_id' => $stream->id,
            'error_code' => 303, 'message' => 'The ad server returned no ads',
        ])->assertNoContent();

        $this->assertDatabaseHas('ad_events', [
            'stream_id' => $stream->id, 'event' => 'error', 'placement' => 'preroll', 'error_code' => 303,
        ]);
    }

    public function test_unknown_events_and_placements_are_rejected(): void
    {
        $this->postJson('/api/ads/event', ['event' => 'hack', 'placement' => 'preroll'])->assertUnprocessable();
        $this->postJson('/api/ads/event', ['event' => 'impression', 'placement' => 'banner'])->assertUnprocessable();
        $this->postJson('/api/ads/event', ['event' => 'impression', 'placement' => 'preroll', 'stream_id' => 99999])->assertUnprocessable();

        $this->assertSame(0, AdEvent::count());
    }

    public function test_the_admin_report_adds_up_impressions_completion_and_errors(): void
    {
        $stream = $this->liveStream();
        $log = function (string $event, string $placement, array $extra = []) use ($stream) {
            AdEvent::create(['stream_id' => $stream->id, 'event' => $event, 'placement' => $placement, ...$extra]);
        };

        foreach (range(1, 10) as $i) {
            $log('request', 'preroll');
        }
        foreach (range(1, 8) as $i) {
            $log('impression', 'preroll');
        }
        foreach (range(1, 6) as $i) {
            $log('complete', 'preroll');
        }
        $log('skip', 'preroll');
        $log('skip', 'preroll');
        $log('click', 'preroll');
        $log('error', 'preroll', ['error_code' => 303, 'message' => 'no ads']);
        $log('error', 'preroll', ['error_code' => 303, 'message' => 'no ads']);
        $log('request', 'midroll');
        $log('impression', 'midroll');

        // Too old for the 30-day default report
        AdEvent::unguarded(fn () => AdEvent::create([
            'stream_id' => $stream->id, 'event' => 'impression', 'placement' => 'preroll', 'created_at' => now()->subDays(60),
        ]));

        $this->actingAs($this->admin())->get('/admin/ads')->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Admin/Ads')
                ->where('analytics.totals.request', 11)
                ->where('analytics.totals.impression', 9)
                ->where('analytics.totals.complete', 6)
                ->where('analytics.totals.error', 2)
                ->where('analytics.byPlacement.preroll.impression', 8)
                ->where('analytics.byPlacement.midroll.impression', 1)
                ->where('analytics.rates.fill', 81.8)          // 9 / 11
                ->where('analytics.rates.completion', 66.7)    // 6 / 9
                ->where('analytics.rates.skip', 22.2)          // 2 / 9
                ->where('analytics.rates.ctr', 11.11)          // 1 / 9
                ->where('analytics.errors.0.code', 303)
                ->where('analytics.errors.0.total', 2)
                ->where('analytics.topStreams.0.title', 'Live show')
                ->where('analytics.topStreams.0.impressions', 9)
                ->has('analytics.daily', 1));

        // A wider window picks up the older impression
        $this->actingAs($this->admin())->get('/admin/ads?range=90')
            ->assertInertia(fn ($page) => $page->where('analytics.totals.impression', 10)->where('range', 90));
    }

    public function test_the_report_has_empty_rates_when_nothing_was_recorded(): void
    {
        $this->actingAs($this->admin())->get('/admin/ads')->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('analytics.totals.request', 0)
                ->where('analytics.rates.fill', null)
                ->where('analytics.rates.completion', null));
    }
}
