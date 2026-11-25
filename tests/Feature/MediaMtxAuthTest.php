<?php

namespace Tests\Feature;

use App\Models\Channel;
use App\Models\Stream;
use App\Models\StreamKey;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class MediaMtxAuthTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
    }

    public function test_read_action_is_allowed_for_public_viewers(): void
    {
        $response = $this->postJson('/api/mediamtx/auth', [
            'action' => 'read',
            'path' => 'kairos_1080',
            'protocol' => 'hls',
            'ip' => '127.0.0.1',
        ]);

        $response->assertStatus(200);
        $response->assertJson([
            'status' => 'ok',
            'message' => 'Read access granted.',
        ]);
    }

    public function test_publish_action_fails_without_valid_stream_key(): void
    {
        $user = User::factory()->create(['username' => 'testbroadcaster']);
        $channel = Channel::create([
            'user_id' => $user->id,
            'name' => 'Test Broadcaster',
            'slug' => 'testbroadcaster',
        ]);
        StreamKey::generateForChannel($channel);

        $response = $this->postJson('/api/mediamtx/auth', [
            'action' => 'publish',
            'path' => 'testbroadcaster_1080',
            'password' => 'invalid_stream_key',
            'protocol' => 'rtmp',
            'ip' => '127.0.0.1',
        ]);

        $response->assertStatus(401);
    }

    public function test_publish_action_succeeds_with_valid_stream_key(): void
    {
        $user = User::factory()->create(['username' => 'creator1']);
        $channel = Channel::create([
            'user_id' => $user->id,
            'name' => 'Creator 1',
            'slug' => 'creator1',
        ]);
        $rawKey = StreamKey::generateForChannel($channel);

        $response = $this->postJson('/api/mediamtx/auth', [
            'action' => 'publish',
            'path' => 'creator1_1080',
            'password' => $rawKey,
            'protocol' => 'rtmp',
            'ip' => '127.0.0.1',
        ]);

        $response->assertStatus(200);
        $this->assertDatabaseHas('channels', [
            'id' => $channel->id,
            'is_live' => true,
        ]);
    }

    public function test_publish_action_is_rejected_for_banned_user(): void
    {
        $user = User::factory()->create([
            'username' => 'banneduser',
            'is_banned' => true,
        ]);
        $channel = Channel::create([
            'user_id' => $user->id,
            'name' => 'Banned User',
            'slug' => 'banneduser',
        ]);
        $rawKey = StreamKey::generateForChannel($channel);

        $response = $this->postJson('/api/mediamtx/auth', [
            'action' => 'publish',
            'path' => 'banneduser_1080',
            'password' => $rawKey,
            'protocol' => 'rtmp',
            'ip' => '127.0.0.1',
        ]);

        $response->assertStatus(403);
    }
}
