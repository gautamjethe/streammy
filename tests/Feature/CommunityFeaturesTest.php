<?php

namespace Tests\Feature;

use App\Events\StreamRoomEvent;
use App\Events\UserNotificationCreated;
use App\Models\Channel;
use App\Models\ChannelEmote;
use App\Models\ChatMessage;
use App\Models\RewardRedemption;
use App\Models\Stream;
use App\Models\User;
use App\Models\ViewerSession;
use App\Notifications\ChannelWentLive;
use App\Services\ChannelPoints;
use Illuminate\Broadcasting\BroadcastException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Broadcast;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/** Emotes, mentions & replies, the notification centre, leaderboards, overlay widgets and the embed player. */
class CommunityFeaturesTest extends TestCase
{
    use RefreshDatabase;

    private User $owner;

    private Channel $channel;

    private Stream $stream;

    protected function setUp(): void
    {
        parent::setUp();
        $this->owner = User::factory()->create(['role' => 'streamer', 'username' => 'arenahost']);
        $this->channel = Channel::create(['user_id' => $this->owner->id, 'name' => 'Arena', 'slug' => 'arena', 'is_live' => true]);
        $this->stream = Stream::create(['channel_id' => $this->channel->id, 'title' => 'Finals', 'is_live' => true, 'started_at' => now()]);
        $this->channel->update(['current_stream_id' => $this->stream->id]);
    }

    private function say(User $user, string $text, ?int $replyTo = null)
    {
        return $this->actingAs($user)->postJson("/api/streams/{$this->stream->id}/messages", ['message' => $text, 'reply_to_id' => $replyTo]);
    }

    /* ------------------------------------------------------------- Emotes */

    public function test_streamer_uploads_emotes_that_reach_the_watch_page(): void
    {
        Storage::fake('public');

        $this->actingAs($this->owner)->post('/dashboard/emotes', [
            'code' => 'arenaHype',
            'image' => UploadedFile::fake()->image('hype.png', 112, 112),
        ])->assertSessionHasNoErrors();

        $emote = ChannelEmote::firstOrFail();
        Storage::disk('public')->assertExists($emote->image_path);

        $props = $this->get("/stream/{$this->stream->unique_id}")->assertOk()->viewData('page')['props'];
        $this->assertSame('arenaHype', $props['emotes'][0]['code']);
        $this->assertStringStartsWith('/storage/emotes/', $props['emotes'][0]['url']);

        // Same code twice, bad codes and wrong files are refused
        $this->actingAs($this->owner)->post('/dashboard/emotes', ['code' => 'arenaHype', 'image' => UploadedFile::fake()->image('a.png', 64, 64)])
            ->assertSessionHasErrors('code');
        $this->actingAs($this->owner)->post('/dashboard/emotes', ['code' => 'no spaces!', 'image' => UploadedFile::fake()->image('a.png', 64, 64)])
            ->assertSessionHasErrors('code');
        $this->actingAs($this->owner)->post('/dashboard/emotes', ['code' => 'huge', 'image' => UploadedFile::fake()->image('a.png', 2000, 2000)])
            ->assertSessionHasErrors('image');

        $this->actingAs($this->owner)->delete("/dashboard/emotes/{$emote->id}");
        $this->assertDatabaseCount('channel_emotes', 0);
        Storage::disk('public')->assertMissing($emote->image_path);
    }

    public function test_streamers_cannot_delete_other_channels_emotes(): void
    {
        $emote = $this->channel->emotes()->create(['code' => 'mine', 'image_path' => 'emotes/1/x.png']);
        $other = User::factory()->create();
        Channel::create(['user_id' => $other->id, 'name' => 'Other', 'slug' => 'other']);

        $this->actingAs($other)->delete("/dashboard/emotes/{$emote->id}")->assertNotFound();
        $this->assertDatabaseHas('channel_emotes', ['id' => $emote->id]);
    }

    /* ------------------------------------------------- Mentions & replies */

    public function test_mentions_notify_the_mentioned_person_once_a_minute(): void
    {
        $alice = User::factory()->create(['username' => 'alice']);
        $bob = User::factory()->create(['username' => 'bob']);

        $this->say($bob, 'gg @Alice and @bob and @nobody_here')->assertCreated();

        $this->assertSame(1, $alice->notifications()->count());
        $this->assertSame(0, $bob->notifications()->count()); // never yourself
        $data = $alice->notifications()->first()->data;
        $this->assertSame('mention', $data['kind']);
        $this->assertSame("/stream/{$this->stream->unique_id}", $data['link']);

        // Spamming the same person doesn't flood their bell
        $this->say($bob, '@alice again');
        $this->assertSame(1, $alice->notifications()->count());

        $this->travel(61)->seconds();
        $this->say($bob, '@alice later');
        $this->assertSame(2, $alice->notifications()->count());
    }

    public function test_replies_point_at_their_parent_and_notify_its_author(): void
    {
        $alice = User::factory()->create(['username' => 'alice']);
        $bob = User::factory()->create(['username' => 'bob']);

        $parentId = $this->say($alice, 'Who wins?')->json('id');
        $reply = $this->say($bob, 'Blue team', $parentId)->assertCreated();

        $reply->assertJsonPath('reply_to.id', $parentId)
            ->assertJsonPath('reply_to.username', 'alice')
            ->assertJsonPath('reply_to.message', 'Who wins?');
        $this->assertSame('reply', $alice->notifications()->first()->data['kind']);

        // Thread: the parent and its replies (opening a reply shows the same thread)
        $this->getJson("/api/messages/{$reply->json('id')}/thread")
            ->assertOk()->assertJsonPath('root.id', $parentId)->assertJsonCount(1, 'replies');

        // Chat history carries the reply summary too
        $this->getJson("/api/streams/{$this->stream->id}/messages")->assertJsonPath('messages.1.reply_to.username', 'alice');
    }

    public function test_replies_must_target_a_visible_message_in_the_same_stream(): void
    {
        $alice = User::factory()->create();
        $otherStream = Stream::create(['channel_id' => $this->channel->id, 'title' => 'Old', 'is_live' => false]);
        $elsewhere = ChatMessage::create(['stream_id' => $otherStream->id, 'channel_id' => $this->channel->id, 'user_id' => $alice->id, 'message' => 'hi']);
        $deleted = ChatMessage::create(['stream_id' => $this->stream->id, 'channel_id' => $this->channel->id, 'user_id' => $alice->id, 'message' => 'x', 'is_deleted' => true]);

        $this->say($alice, 'nope', $elsewhere->id)->assertStatus(422);
        $this->say($alice, 'nope', $deleted->id)->assertStatus(422);
    }

    public function test_chat_still_works_when_the_websocket_server_is_down(): void
    {
        Broadcast::extend('down', fn () => new class extends \Illuminate\Broadcasting\Broadcasters\Broadcaster
        {
            public function auth($request) {}

            public function validAuthenticationResponse($request, $result) {}

            public function broadcast(array $channels, $event, array $payload = [])
            {
                throw new BroadcastException('Reverb is down');
            }
        });
        config(['broadcasting.connections.down' => ['driver' => 'down'], 'broadcasting.default' => 'down']);

        $alice = User::factory()->create(['username' => 'alice']);
        $bob = User::factory()->create();

        // Message, mention notification and viewer count all broadcast; none of them may fail the request
        $this->say($bob, 'hi @alice')->assertCreated();
        $this->assertSame(1, $alice->notifications()->count());
        $this->actingAs($bob)->postJson('/channel/arena/follow')->assertOk();
    }

    /* ------------------------------------------------- Notification centre */

    public function test_notification_centre_lists_and_marks_notifications_read(): void
    {
        Event::fake([UserNotificationCreated::class]);
        $alice = User::factory()->create(['username' => 'alice']);
        $this->say($this->owner, 'welcome @alice');

        Event::assertDispatched(UserNotificationCreated::class, fn ($e) => $e->userId === $alice->id && $e->unreadCount === 1);

        $list = $this->actingAs($alice)->getJson('/api/notifications')->assertOk()
            ->assertJsonPath('unread_count', 1)
            ->assertJsonPath('notifications.0.kind', 'mention')
            ->assertJsonPath('notifications.0.unread', true);
        $id = $list->json('notifications.0.id');

        // Someone else can't mark my notification
        $this->actingAs($this->owner)->postJson("/api/notifications/{$id}/read")->assertOk();
        $this->assertNull($alice->notifications()->first()->read_at);

        $this->actingAs($alice)->postJson("/api/notifications/{$id}/read")->assertJsonPath('unread_count', 0);
        $this->actingAs($alice)->getJson('/api/notifications')->assertJsonPath('notifications.0.unread', false);

        $this->actingAs($alice)->deleteJson('/api/notifications')->assertOk();
        $this->assertSame(0, $alice->notifications()->count());
    }

    public function test_guests_get_an_empty_notification_list(): void
    {
        $this->getJson('/api/notifications')->assertOk()->assertJson(['unread_count' => 0, 'notifications' => []]);
        $this->postJson('/api/notifications/mark-all-read')->assertUnauthorized();
    }

    public function test_go_live_alerts_are_stored_in_the_notification_centre(): void
    {
        $fan = User::factory()->create(['notify_live_email' => false, 'notify_live_push' => false]);
        $notification = new ChannelWentLive($this->stream);

        $this->assertSame(['database'], $notification->via($fan));
        $fan->notify($notification);

        $this->actingAs($fan)->getJson('/api/notifications')
            ->assertJsonPath('notifications.0.kind', 'live')
            ->assertJsonPath('notifications.0.link', "/stream/{$this->stream->unique_id}");
    }

    public function test_redemptions_notify_the_streamer_and_the_outcome_notifies_the_viewer(): void
    {
        $reward = $this->channel->rewards()->create(['title' => 'Pick a song', 'cost' => 100]);
        $viewer = User::factory()->create();
        ChannelPoints::credit($this->channel->id, $viewer->id, 500, 'test', 'seed');

        $this->actingAs($viewer)->postJson("/api/rewards/{$reward->id}/redeem", ['stream_id' => $this->stream->id])->assertCreated();
        $this->assertSame('redemption', $this->owner->notifications()->first()->data['kind']);

        $redemption = RewardRedemption::firstOrFail();
        $this->actingAs($this->owner)->post("/dashboard/channel-points/redemptions/{$redemption->id}/reject");

        $data = $viewer->notifications()->first()->data;
        $this->assertStringContainsString('declined', $data['title']);
        $this->assertStringContainsString('refunded', $data['body']);
    }

    /* ---------------------------------------------------------- Leaderboards */

    public function test_leaderboards_rank_chatters_and_points(): void
    {
        $chatty = User::factory()->create(['username' => 'chatty']);
        $quiet = User::factory()->create(['username' => 'quiet']);
        foreach ([$chatty, $chatty, $chatty, $quiet, $this->owner] as $u) {
            ChatMessage::create(['stream_id' => $this->stream->id, 'channel_id' => $this->channel->id, 'user_id' => $u->id, 'message' => 'hi']);
        }
        // Deleted messages don't count
        ChatMessage::create(['stream_id' => $this->stream->id, 'channel_id' => $this->channel->id, 'user_id' => $quiet->id, 'message' => 'x', 'is_deleted' => true]);
        ChannelPoints::credit($this->channel->id, $quiet->id, 900, 'test', 'seed');
        ChannelPoints::credit($this->channel->id, $chatty->id, 300, 'test', 'seed');

        $this->actingAs($chatty)->getJson("/api/streams/{$this->stream->id}/leaderboards")->assertOk()
            ->assertJsonCount(2, 'top_chatters') // the streamer isn't ranked in their own chat
            ->assertJsonPath('top_chatters.0.username', 'chatty')
            ->assertJsonPath('top_chatters.0.value', 3)
            ->assertJsonPath('top_chatters.1.value', 1)
            ->assertJsonPath('points.0.username', 'quiet')
            ->assertJsonPath('me.points_rank', 2)
            ->assertJsonPath('me.messages', 3);
    }

    /* ------------------------------------------------------ Overlay widgets */

    public function test_new_followers_reach_the_alerts_overlay_once_and_move_the_goal(): void
    {
        Event::fake([StreamRoomEvent::class]);
        $this->channel->update(['follower_goal_title' => 'Road to 100', 'follower_goal_target' => 100]);
        $token = $this->channel->ensureOverlayToken();
        $fan = User::factory()->create(['username' => 'fan']);

        $this->actingAs($fan)->postJson('/channel/arena/follow')->assertJsonPath('following', true);
        $this->actingAs($fan)->postJson('/channel/arena/follow')->assertJsonPath('following', false);
        $this->actingAs($fan)->postJson('/channel/arena/follow')->assertJsonPath('following', true);

        $state = $this->getJson("/overlay/{$token}/state")->assertOk();
        $state->assertJsonCount(1, 'alerts')->assertJsonPath('alerts.0.user', 'fan');
        $state->assertJsonPath('goal.current', 1)->assertJsonPath('goal.target', 100)->assertJsonPath('goal.title', 'Road to 100');

        Event::assertDispatchedTimes(StreamRoomEvent::class, 4); // 1 alert + 3 goal updates
    }

    public function test_streamer_sets_the_follower_goal(): void
    {
        $this->actingAs($this->owner)->put('/dashboard/overlays/goal', ['title' => 'Next milestone', 'target' => 50])->assertSessionHasNoErrors();
        $this->assertSame(50, $this->channel->fresh()->follower_goal_target);

        $this->actingAs($this->owner)->put('/dashboard/overlays/goal', ['target' => 0])->assertSessionHasErrors('target');

        // Empty target turns the goal off
        $this->actingAs($this->owner)->put('/dashboard/overlays/goal', ['title' => '', 'target' => null]);
        $token = $this->channel->fresh()->ensureOverlayToken();
        $this->getJson("/overlay/{$token}/state")->assertJsonPath('goal', null);
    }

    public function test_chat_overlay_shows_the_live_chat_with_emotes(): void
    {
        $token = $this->channel->ensureOverlayToken();
        $this->channel->emotes()->create(['code' => 'gg', 'image_path' => 'emotes/1/gg.png']);
        ChatMessage::create(['stream_id' => $this->stream->id, 'channel_id' => $this->channel->id, 'user_id' => $this->owner->id, 'message' => 'gg']);

        $this->get("/overlay/{$token}/chat")->assertOk();
        $this->getJson("/overlay/{$token}/chat/messages")->assertOk()
            ->assertJsonPath('stream_id', $this->stream->id)
            ->assertJsonPath('messages.0.message', 'gg')
            ->assertJsonPath('emotes.0.code', 'gg');
        $this->getJson('/overlay/wrong/chat/messages')->assertNotFound();
        $this->get('/overlay/wrong/goal')->assertNotFound();
    }

    /* ------------------------------------------------------------- Embed */

    public function test_embed_player_shows_the_live_public_stream_and_counts_viewers_without_points(): void
    {
        $page = $this->get('/embed/arena')->assertOk()->viewData('page');
        $this->assertSame('Embed', $page['component']);
        $this->assertSame($this->stream->id, $page['props']['stream']['id']);
        $this->assertNotSame('', $page['props']['qualities']['720p']);

        $viewer = User::factory()->create();
        $this->actingAs($viewer)->postJson("/api/embed/{$this->stream->id}/heartbeat", ['session_token' => 'embed-1'])
            ->assertOk()->assertJsonPath('points_awarded', 0);

        $session = ViewerSession::where('session_token', 'embed-1')->firstOrFail();
        $this->assertSame('embed', $session->source);
        $this->assertNull($session->user_id); // the stateless endpoint never knows who is watching
    }

    public function test_embed_player_is_offline_for_private_or_ended_streams(): void
    {
        $this->stream->update(['visibility' => 'private']);
        $this->assertNull($this->get('/embed/arena')->assertOk()->viewData('page')['props']['stream']);

        $this->get('/embed/nobody')->assertNotFound();
    }
}
