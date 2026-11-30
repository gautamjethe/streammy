<?php

namespace Tests\Feature;

use App\Events\ChatMessageDeleted;
use App\Events\ChatMessageSent;
use App\Events\ChatUserCleared;
use App\Events\StreamChatClosed;
use App\Events\StreamViewersUpdated;
use App\Models\Channel;
use App\Models\ChatMessage;
use App\Models\Stream;
use App\Models\User;
use App\Models\ViewerSession;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Tests\TestCase;

class ChatRealtimeTest extends TestCase
{
    use RefreshDatabase;

    private function setupStream(array $streamOverrides = []): array
    {
        $owner = User::factory()->create(['username' => 'owner']);
        $channel = Channel::create(['user_id' => $owner->id, 'name' => 'Owner', 'slug' => 'owner']);
        $stream = Stream::create(array_merge([
            'channel_id' => $channel->id,
            'title' => 'Show',
            'language' => 'en',
            'visibility' => 'public',
            'is_live' => true,
            'started_at' => now(),
        ], $streamOverrides));

        return [$owner, $channel, $stream];
    }

    public function test_sending_a_message_broadcasts_it_to_the_stream_channel(): void
    {
        Event::fake([ChatMessageSent::class]);
        [, , $stream] = $this->setupStream();
        $viewer = User::factory()->create(['username' => 'viewer']);

        $this->actingAs($viewer)
            ->postJson("/api/streams/{$stream->id}/messages", ['message' => 'hello'])
            ->assertCreated();

        Event::assertDispatched(ChatMessageSent::class, function ($e) use ($stream) {
            $channels = $e->broadcastOn();

            return $e->message->message === 'hello'
                && $channels[0]->name === 'stream.'.$stream->id
                && $e->broadcastAs() === 'message.sent'
                && $e->broadcastWith()['message']['user']['username'] === 'viewer';
        });
    }

    public function test_ended_stream_does_not_broadcast_chat(): void
    {
        Event::fake([ChatMessageSent::class]);
        [, , $stream] = $this->setupStream(['is_live' => false, 'ended_at' => now()]);
        $viewer = User::factory()->create(['username' => 'viewer']);

        $this->actingAs($viewer)
            ->postJson("/api/streams/{$stream->id}/messages", ['message' => 'too late'])
            ->assertForbidden();

        Event::assertNotDispatched(ChatMessageSent::class);
    }

    public function test_ending_a_stream_closes_the_chat_room(): void
    {
        Event::fake([StreamChatClosed::class]);
        [, , $stream] = $this->setupStream();

        $stream->update(['is_live' => false, 'ended_at' => now()]);

        Event::assertDispatched(StreamChatClosed::class, fn ($e) => $e->streamId === $stream->id);
    }

    public function test_moderation_actions_are_broadcast(): void
    {
        Event::fake([ChatMessageDeleted::class, ChatUserCleared::class]);
        [$owner, $channel, $stream] = $this->setupStream();
        $viewer = User::factory()->create(['username' => 'viewer']);
        $message = ChatMessage::create([
            'stream_id' => $stream->id, 'channel_id' => $channel->id,
            'user_id' => $viewer->id, 'message' => 'bad', 'badge' => 'viewer',
        ]);

        $this->actingAs($owner)->deleteJson("/api/messages/{$message->id}")->assertOk();
        Event::assertDispatched(ChatMessageDeleted::class, fn ($e) => $e->messageId === $message->id);

        $this->actingAs($owner)->postJson("/api/channels/{$channel->id}/moderate", [
            'user_id' => $viewer->id, 'action' => 'ban',
        ])->assertOk();
        Event::assertDispatched(ChatUserCleared::class, fn ($e) => $e->userId === $viewer->id && $e->streamId === $stream->id);
    }

    public function test_heartbeat_broadcasts_the_new_viewer_count_only_when_it_changes(): void
    {
        Event::fake([StreamViewersUpdated::class]);
        [, , $stream] = $this->setupStream(['current_viewers' => 0]);

        $this->postJson("/api/streams/{$stream->id}/heartbeat", ['session_token' => 'viewer-a'])->assertOk();
        $this->postJson("/api/streams/{$stream->id}/heartbeat", ['session_token' => 'viewer-b'])->assertOk();
        // Same viewer again: the count is unchanged, so nothing new is pushed
        $this->postJson("/api/streams/{$stream->id}/heartbeat", ['session_token' => 'viewer-b'])->assertOk();

        Event::assertDispatchedTimes(StreamViewersUpdated::class, 2);
        Event::assertDispatched(StreamViewersUpdated::class, function ($e) use ($stream) {
            return $e->streamId === $stream->id
                && $e->currentViewers === 2
                && $e->broadcastAs() === 'viewers.updated'
                && $e->broadcastWith() === ['current_viewers' => 2, 'peak_viewers' => 2]
                && $e->broadcastOn()[0]->name === 'stream.'.$stream->id;
        });
    }

    public function test_leaving_drops_the_viewer_count_immediately(): void
    {
        [, , $stream] = $this->setupStream(['current_viewers' => 0]);
        $this->postJson("/api/streams/{$stream->id}/heartbeat", ['session_token' => 'viewer-a'])->assertOk();
        $this->postJson("/api/streams/{$stream->id}/heartbeat", ['session_token' => 'viewer-b'])->assertOk();
        $this->assertSame(2, $stream->fresh()->current_viewers);

        Event::fake([StreamViewersUpdated::class]);
        $this->postJson("/api/streams/{$stream->id}/leave", ['session_token' => 'viewer-a'])
            ->assertOk();

        $this->assertSame(1, $stream->fresh()->current_viewers);
        $this->assertSame(2, $stream->fresh()->peak_viewers); // the peak never goes down
        Event::assertDispatched(StreamViewersUpdated::class, fn ($e) => $e->currentViewers === 1);
    }

    public function test_leave_with_an_unknown_token_changes_nothing(): void
    {
        [, , $stream] = $this->setupStream(['current_viewers' => 0]);
        $this->postJson("/api/streams/{$stream->id}/heartbeat", ['session_token' => 'viewer-a'])->assertOk();

        $this->postJson("/api/streams/{$stream->id}/leave", ['session_token' => 'someone-else'])->assertOk();
        $this->postJson("/api/streams/{$stream->id}/leave")->assertOk();

        $this->assertSame(1, $stream->fresh()->current_viewers);
    }

    public function test_the_scheduled_sweep_expires_stale_viewers(): void
    {
        [, , $stream] = $this->setupStream(['current_viewers' => 0]);
        $this->postJson("/api/streams/{$stream->id}/heartbeat", ['session_token' => 'viewer-a'])->assertOk();
        $this->postJson("/api/streams/{$stream->id}/heartbeat", ['session_token' => 'viewer-b'])->assertOk();

        // viewer-a stopped sending heartbeats a while ago
        ViewerSession::where('session_token', 'viewer-a')->update(['expires_at' => now()->subMinute()]);

        Event::fake([StreamViewersUpdated::class]);
        Stream::where('is_live', true)->each(fn ($s) => \App\Services\ViewerCounter::refresh($s));

        $this->assertSame(1, $stream->fresh()->current_viewers);
        Event::assertDispatched(StreamViewersUpdated::class, fn ($e) => $e->currentViewers === 1);
    }

    public function test_waiting_viewers_on_a_scheduled_stream_are_counted_without_inflating_peak_or_views(): void
    {
        [, , $stream] = $this->setupStream([
            'is_live' => false,
            'is_scheduled' => true,
            'started_at' => null,
            'scheduled_for' => now()->addHour(),
        ]);

        Event::fake([StreamViewersUpdated::class]);

        $this->postJson("/api/streams/{$stream->id}/heartbeat", ['session_token' => 'viewer-a'])->assertOk();
        $this->postJson("/api/streams/{$stream->id}/heartbeat", ['session_token' => 'viewer-b'])->assertOk();

        $fresh = $stream->fresh();
        $this->assertSame(2, $fresh->current_viewers);
        $this->assertSame(0, $fresh->peak_viewers);
        $this->assertSame(0, $fresh->total_views);

        // The waiting count is pushed over the WebSocket like a live count
        Event::assertDispatched(StreamViewersUpdated::class, fn ($e) => $e->currentViewers === 2);

        // Leaving while waiting drops the count right away
        $this->postJson("/api/streams/{$stream->id}/leave", ['session_token' => 'viewer-a'])->assertOk();
        $this->assertSame(1, $stream->fresh()->current_viewers);
    }

    public function test_websocket_settings_are_only_shared_when_reverb_is_configured(): void
    {
        [, , $stream] = $this->setupStream();

        // phpunit uses the null broadcaster
        $props = $this->get('/stream/'.$stream->unique_id)->viewData('page')['props'];
        $this->assertNull($props['reverb']);

        config([
            'broadcasting.default' => 'reverb',
            'broadcasting.connections.reverb.key' => 'abc123',
        ]);
        $props = $this->get('/stream/'.$stream->unique_id)->viewData('page')['props'];
        $this->assertSame('abc123', $props['reverb']['key']);
    }
}
