<?php

namespace Tests\Feature;

use App\Models\Channel;
use App\Models\ChatMessage;
use App\Models\Stream;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class LiveStreamingTest extends TestCase
{
    use RefreshDatabase;

    public function test_can_view_channel_watch_page(): void
    {
        $user = User::factory()->create(['username' => 'ninja']);
        $channel = Channel::create([
            'user_id' => $user->id,
            'name' => 'Ninja',
            'slug' => 'ninja',
            'title' => 'Ninja Live Streaming',
            'is_live' => true,
        ]);

        $stream = Stream::create([
            'channel_id' => $channel->id,
            'title' => 'Ninja Live Streaming',
            'is_live' => true,
            'language' => 'en',
            'visibility' => 'public',
        ]);

        $response = $this->get("/watch/{$channel->slug}");
        $response->assertRedirect("/stream/{$stream->unique_id}");

        $streamResponse = $this->get("/stream/{$stream->unique_id}");
        $streamResponse->assertStatus(200);
    }

    public function test_viewer_heartbeat_updates_presence(): void
    {
        $user = User::factory()->create(['username' => 'streamer1']);
        $channel = Channel::create([
            'user_id' => $user->id,
            'name' => 'Streamer 1',
            'slug' => 'streamer1',
            'is_live' => true,
        ]);

        $stream = Stream::create([
            'channel_id' => $channel->id,
            'title' => 'Test Stream',
            'is_live' => true,
            'current_viewers' => 0,
        ]);

        $response = $this->postJson("/api/streams/{$stream->id}/heartbeat", [
            'session_token' => 'test-session-12345',
        ]);

        $response->assertStatus(200);
        $response->assertJson([
            'current_viewers' => 1,
        ]);

        $this->assertDatabaseHas('streams', [
            'id' => $stream->id,
            'current_viewers' => 1,
        ]);
    }

    public function test_authenticated_user_can_send_chat_message(): void
    {
        $streamer = User::factory()->create(['username' => 'streamer2']);
        $channel = Channel::create([
            'user_id' => $streamer->id,
            'name' => 'Streamer 2',
            'slug' => 'streamer2',
        ]);

        $stream = Stream::create([
            'channel_id' => $channel->id,
            'title' => 'Chatting Test',
            'is_live' => true,
        ]);

        $viewer = User::factory()->create(['username' => 'viewer1']);

        $response = $this->actingAs($viewer)->postJson("/api/streams/{$stream->id}/messages", [
            'message' => 'Hello chat and streamer!',
        ]);

        $response->assertStatus(201);
        $this->assertDatabaseHas('chat_messages', [
            'stream_id' => $stream->id,
            'user_id' => $viewer->id,
            'message' => 'Hello chat and streamer!',
        ]);
    }

    public function test_user_can_follow_and_unfollow_channel(): void
    {
        $streamer = User::factory()->create(['username' => 'prostreamer']);
        $channel = Channel::create([
            'user_id' => $streamer->id,
            'name' => 'Pro Streamer',
            'slug' => 'prostreamer',
            'followers_count' => 0,
        ]);

        $viewer = User::factory()->create();

        // Follow
        $response = $this->actingAs($viewer)->postJson("/channel/{$channel->slug}/follow");
        $response->assertStatus(200);
        $response->assertJson(['following' => true, 'followers_count' => 1]);

        // Unfollow
        $response2 = $this->actingAs($viewer)->postJson("/channel/{$channel->slug}/follow");
        $response2->assertStatus(200);
        $response2->assertJson(['following' => false, 'followers_count' => 0]);
    }
}
