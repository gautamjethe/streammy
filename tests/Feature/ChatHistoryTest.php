<?php

namespace Tests\Feature;

use App\Models\Channel;
use App\Models\ChatMessage;
use App\Models\Stream;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ChatHistoryTest extends TestCase
{
    use RefreshDatabase;

    public function test_chat_poll_returns_the_newest_100_messages_oldest_first(): void
    {
        $owner = User::factory()->create(['username' => 'owner']);
        $channel = Channel::create(['user_id' => $owner->id, 'name' => 'Owner', 'slug' => 'owner']);
        $stream = Stream::create([
            'channel_id' => $channel->id,
            'title' => 'Busy stream',
            'language' => 'en',
            'visibility' => 'public',
            'is_live' => true,
            'started_at' => now(),
        ]);

        for ($i = 1; $i <= 120; $i++) {
            ChatMessage::create([
                'stream_id' => $stream->id,
                'channel_id' => $channel->id,
                'user_id' => $owner->id,
                'message' => "msg {$i}",
                'badge' => 'viewer',
            ]);
        }

        $messages = $this->getJson("/api/streams/{$stream->id}/messages")->assertOk()->json();

        $this->assertCount(100, $messages);
        $this->assertSame('msg 21', $messages[0]['message']);
        $this->assertSame('msg 120', $messages[99]['message']);
    }

    public function test_watch_page_preloads_the_latest_messages(): void
    {
        $owner = User::factory()->create(['username' => 'owner']);
        $channel = Channel::create(['user_id' => $owner->id, 'name' => 'Owner', 'slug' => 'owner']);
        $stream = Stream::create([
            'channel_id' => $channel->id,
            'title' => 'Busy stream',
            'language' => 'en',
            'visibility' => 'public',
            'is_live' => true,
            'started_at' => now(),
        ]);

        for ($i = 1; $i <= 80; $i++) {
            ChatMessage::create([
                'stream_id' => $stream->id,
                'channel_id' => $channel->id,
                'user_id' => $owner->id,
                'message' => "msg {$i}",
                'badge' => 'viewer',
            ]);
        }

        $props = $this->get('/stream/'.$stream->unique_id)->assertOk()->viewData('page')['props'];

        $this->assertCount(50, $props['initialMessages']);
        $this->assertSame('msg 80', end($props['initialMessages'])['message']);
    }
}
