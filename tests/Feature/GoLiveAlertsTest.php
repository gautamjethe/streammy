<?php

namespace Tests\Feature;

use App\Models\Channel;
use App\Models\PushSubscription;
use App\Models\Stream;
use App\Models\User;
use App\Notifications\ChannelWentLive;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\URL;
use Tests\TestCase;

class GoLiveAlertsTest extends TestCase
{
    use RefreshDatabase;

    private Channel $channel;

    protected function setUp(): void
    {
        parent::setUp();
        Notification::fake();

        $owner = User::factory()->create(['role' => 'streamer']);
        $this->channel = Channel::create(['user_id' => $owner->id, 'name' => 'Alerts', 'slug' => 'alerts']);
    }

    private function follower(bool $bell = true, array $attributes = []): User
    {
        $user = User::factory()->create($attributes);
        $this->channel->followers()->attach($user->id, ['notifications_enabled' => $bell]);

        return $user;
    }

    private function goLive(array $attributes = []): Stream
    {
        $stream = Stream::create(['channel_id' => $this->channel->id, 'title' => 'Ranked grind'] + $attributes);
        $stream->update(['is_live' => true, 'started_at' => now()]);

        return $stream;
    }

    public function test_followers_with_the_bell_on_are_alerted_when_the_stream_goes_live(): void
    {
        $fan = $this->follower();
        $muted = $this->follower(bell: false);
        $optedOut = $this->follower(attributes: ['notify_live_email' => false, 'notify_live_push' => false]);
        $stranger = User::factory()->create();

        $this->goLive();

        Notification::assertSentTo($fan, ChannelWentLive::class);
        Notification::assertNotSentTo($muted, ChannelWentLive::class);
        // Email and push turned off: still listed in the notification centre, nothing else
        Notification::assertSentTo($optedOut, ChannelWentLive::class, fn ($n, array $channels) => $channels === ['database']);
        Notification::assertNotSentTo($stranger, ChannelWentLive::class);
    }

    public function test_followers_are_alerted_only_once_per_broadcast(): void
    {
        $fan = $this->follower();
        $stream = $this->goLive();

        // OBS reconnect / admin toggling live state again
        $stream->update(['is_live' => false]);
        $stream->update(['is_live' => true]);

        Notification::assertSentToTimes($fan, ChannelWentLive::class, 1);
    }

    public function test_restarting_right_away_does_not_alert_again(): void
    {
        $fan = $this->follower();
        $first = $this->goLive();
        $first->update(['is_live' => false, 'ended_at' => now()]);

        $this->travel(5)->minutes();
        $this->goLive(['title' => 'Back again']);

        Notification::assertSentToTimes($fan, ChannelWentLive::class, 1);
    }

    public function test_private_streams_send_no_alerts(): void
    {
        $fan = $this->follower();
        $this->goLive(['visibility' => 'private']);

        Notification::assertNotSentTo($fan, ChannelWentLive::class);
    }

    public function test_alert_goes_by_email_and_push_when_both_are_set_up(): void
    {
        config(['services.webpush.public_key' => 'pub', 'services.webpush.private_key' => 'priv']);
        $fan = $this->follower();
        PushSubscription::create([
            'user_id' => $fan->id, 'endpoint' => 'https://push.example.com/abc',
            'endpoint_hash' => PushSubscription::hashEndpoint('https://push.example.com/abc'),
            'public_key' => 'k', 'auth_token' => 'a',
        ]);

        $this->goLive();

        Notification::assertSentTo($fan, ChannelWentLive::class, function ($notification, array $channels) {
            return in_array('mail', $channels, true) && in_array(\App\Notifications\Channels\WebPushChannel::class, $channels, true);
        });
    }

    public function test_the_bell_mutes_one_channel(): void
    {
        $fan = $this->follower();

        $this->actingAs($fan)->postJson('/channel/alerts/notifications')->assertOk()->assertJson(['notifications_enabled' => false]);
        $this->goLive();

        Notification::assertNotSentTo($fan, ChannelWentLive::class);
    }

    public function test_the_bell_needs_a_follow(): void
    {
        $this->actingAs(User::factory()->create())->postJson('/channel/alerts/notifications')->assertStatus(422);
    }

    public function test_browser_push_subscription_is_saved_once_per_browser(): void
    {
        $user = User::factory()->create();
        $payload = ['endpoint' => 'https://fcm.googleapis.com/fcm/send/xyz', 'keys' => ['p256dh' => 'pk', 'auth' => 'au']];

        $this->actingAs($user)->postJson('/api/push-subscriptions', $payload)->assertOk();
        $this->actingAs($user)->postJson('/api/push-subscriptions', $payload)->assertOk();
        $this->assertSame(1, PushSubscription::count());

        $this->actingAs($user)->postJson('/api/push-subscriptions', ['endpoint' => 'http://insecure.test/x', 'keys' => ['p256dh' => 'a', 'auth' => 'b']])
            ->assertStatus(422);

        $this->actingAs($user)->deleteJson('/api/push-subscriptions', ['endpoint' => $payload['endpoint']])->assertOk();
        $this->assertSame(0, PushSubscription::count());
    }

    public function test_unsubscribe_link_turns_off_go_live_emails_without_login(): void
    {
        $fan = $this->follower();

        $this->get('/notifications/unsubscribe/'.$fan->id)->assertForbidden(); // unsigned
        $this->get(URL::signedRoute('notifications.unsubscribe', ['user' => $fan->id]))->assertRedirect(route('home'));

        $this->assertFalse($fan->fresh()->notify_live_email);
    }

    public function test_email_contains_the_watch_link_and_unsubscribe_link(): void
    {
        $fan = $this->follower();
        $stream = $this->goLive();

        $mail = (new ChannelWentLive($stream))->toMail($fan);
        $this->assertSame(url('/stream/'.$stream->unique_id), $mail->actionUrl);
        $this->assertStringContainsString('notifications/unsubscribe', implode("\n", $mail->outroLines));
    }
}
