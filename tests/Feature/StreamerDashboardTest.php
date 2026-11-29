<?php

namespace Tests\Feature;

use App\Models\Channel;
use App\Models\Stream;
use App\Models\StreamKey;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class StreamerDashboardTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_cannot_access_streamer_dashboard(): void
    {
        $response = $this->get('/dashboard');
        $response->assertRedirect('/login');
    }

    public function test_authenticated_streamer_can_access_dashboard(): void
    {
        $user = User::factory()->create(['role' => 'streamer']);
        Channel::create([
            'user_id' => $user->id,
            'name' => $user->name,
            'slug' => $user->username,
        ]);

        $response = $this->actingAs($user)->get('/dashboard');
        $response->assertStatus(200);
    }

    public function test_streamer_can_update_stream_settings(): void
    {
        $user = User::factory()->create(['role' => 'streamer']);
        $channel = Channel::create([
            'user_id' => $user->id,
            'name' => $user->name,
            'slug' => $user->username,
        ]);

        $response = $this->actingAs($user)->post('/dashboard/create-stream', [
            'title' => 'Championship Finals 2026',
            'language' => 'en',
            'visibility' => 'public',
            'recording_enabled' => true,
            'tags' => ['Tournament', 'Esports'],
        ]);

        $response->assertRedirect();
        $this->assertDatabaseHas('streams', [
            'channel_id' => $channel->id,
            'title' => 'Championship Finals 2026',
            'recording_enabled' => true,
        ]);
    }

    public function test_creating_instant_stream_creates_stream_and_redirects_to_its_page(): void
    {
        $user = User::factory()->create(['role' => 'streamer']);
        $channel = Channel::create([
            'user_id' => $user->id,
            'name' => $user->name,
            'slug' => $user->username,
        ]);

        $payload = [
            'title' => 'Instant Stream',
            'language' => 'en',
            'visibility' => 'public',
            'recording_enabled' => true,
        ];

        $response = $this->actingAs($user)->post('/dashboard/create-stream', $payload);

        $stream = Stream::where('channel_id', $channel->id)->first();
        $this->assertNotNull($stream);
        $this->assertNotEmpty($stream->unique_id);
        $this->assertFalse($stream->is_live);
        $response->assertRedirect("/stream/{$stream->unique_id}");
        $this->assertEquals($stream->id, $channel->fresh()->current_stream_id);

        // Submitting again before going live updates the same stream (no duplicates)
        $this->actingAs($user)->post('/dashboard/create-stream', array_merge($payload, ['title' => 'Renamed']));
        $this->assertEquals(1, Stream::where('channel_id', $channel->id)->count());
        $this->assertEquals('Renamed', $stream->fresh()->title);
    }

    public function test_creating_instant_stream_does_not_overwrite_ended_streams(): void
    {
        $user = User::factory()->create(['role' => 'streamer']);
        $channel = Channel::create([
            'user_id' => $user->id,
            'name' => $user->name,
            'slug' => $user->username,
        ]);

        $ended = Stream::create([
            'channel_id' => $channel->id,
            'title' => 'Old Finished Stream',
            'is_live' => false,
            'started_at' => now()->subDay(),
            'ended_at' => now()->subDay()->addHour(),
        ]);

        $this->actingAs($user)->post('/dashboard/create-stream', [
            'title' => 'Brand New Stream',
            'language' => 'en',
            'visibility' => 'public',
            'recording_enabled' => true,
        ]);

        $this->assertEquals('Old Finished Stream', $ended->fresh()->title);
        $this->assertEquals(2, Stream::where('channel_id', $channel->id)->count());
    }

    public function test_obs_publish_goes_live_on_the_instant_stream_that_was_created(): void
    {
        $user = User::factory()->create(['username' => 'instant_user', 'role' => 'streamer']);
        $channel = Channel::create([
            'user_id' => $user->id,
            'name' => 'Instant User',
            'slug' => 'instant_user',
        ]);
        $rawKey = StreamKey::generateForChannel($channel);

        $this->actingAs($user)->post('/dashboard/create-stream', [
            'title' => 'Ready To Go Live',
            'language' => 'en',
            'visibility' => 'public',
            'recording_enabled' => true,
        ]);
        $stream = Stream::where('channel_id', $channel->id)->first();

        $this->postJson('/api/mediamtx/auth', [
            'action' => 'publish',
            'path' => 'instant_user_1080',
            'password' => $rawKey,
            'protocol' => 'rtmp',
            'ip' => '127.0.0.1',
        ])->assertStatus(200);

        $this->assertEquals(1, Stream::where('channel_id', $channel->id)->count());
        $this->assertTrue($stream->fresh()->is_live);
        $this->assertNotNull($stream->fresh()->started_at);
        $this->assertTrue($channel->fresh()->is_live);
        $this->assertEquals($stream->id, $channel->fresh()->current_stream_id);
    }

    public function test_owner_can_manually_go_live_on_pending_instant_stream(): void
    {
        $user = User::factory()->create(['role' => 'streamer']);
        $channel = Channel::create([
            'user_id' => $user->id,
            'name' => $user->name,
            'slug' => $user->username,
        ]);

        $this->actingAs($user)->post('/dashboard/create-stream', [
            'title' => 'Manual Go Live',
            'language' => 'en',
            'visibility' => 'public',
            'recording_enabled' => false,
        ]);
        $stream = Stream::where('channel_id', $channel->id)->first();

        $this->actingAs($user)
            ->post("/dashboard/streams/{$stream->id}/start")
            ->assertRedirect("/stream/{$stream->unique_id}");

        $this->assertTrue($stream->fresh()->is_live);
        $this->assertNotNull($stream->fresh()->started_at);
        $this->assertTrue($channel->fresh()->is_live);
    }

    public function test_recording_without_reported_duration_falls_back_to_a_non_negative_stream_length(): void
    {
        $user = User::factory()->create(['role' => 'streamer']);
        $channel = Channel::create([
            'user_id' => $user->id,
            'name' => $user->name,
            'slug' => $user->username,
            'is_live' => true,
        ]);
        $stream = Stream::create([
            'channel_id' => $channel->id,
            'title' => 'Short Stream',
            'is_live' => true,
            'started_at' => now()->subSeconds(44),
            'recording_enabled' => true,
        ]);
        $channel->update(['current_stream_id' => $stream->id]);

        $this->actingAs($user)->post('/dashboard/stream/end')->assertRedirect();
        $this->assertEquals(0, \App\Models\Recording::where('stream_id', $stream->id)->count());

        $this->postJson('/api/mediamtx/recording-complete', [
            'channel' => "{$channel->slug}_1080",
            'file_path' => "/var/lib/mediamtx/recordings/{$channel->slug}_1080/x.mp4",
        ])->assertOk()->assertJson(['keep' => true]);

        $recording = \App\Models\Recording::where('stream_id', $stream->id)->first();
        $this->assertNotNull($recording);
        $this->assertGreaterThanOrEqual(40, $recording->duration_seconds);
        $this->assertLessThan(60, $recording->duration_seconds);
    }

    public function test_ending_a_pending_instant_stream_cancels_it(): void
    {
        $user = User::factory()->create(['role' => 'streamer']);
        $channel = Channel::create([
            'user_id' => $user->id,
            'name' => $user->name,
            'slug' => $user->username,
        ]);

        $this->actingAs($user)->post('/dashboard/create-stream', [
            'title' => 'Cancel Me',
            'language' => 'en',
            'visibility' => 'public',
            'recording_enabled' => true,
        ]);
        $this->assertEquals(1, Stream::where('channel_id', $channel->id)->count());

        $this->actingAs($user)->post('/dashboard/stream/end')->assertRedirect();

        $this->assertEquals(0, Stream::where('channel_id', $channel->id)->count());
        $this->assertNull($channel->fresh()->current_stream_id);
        $this->assertFalse($channel->fresh()->is_live);
    }

    public function test_revealing_stream_key_requires_password_verification(): void
    {
        $user = User::factory()->create([
            'password' => Hash::make('secretpassword'),
        ]);
        $channel = Channel::create([
            'user_id' => $user->id,
            'name' => $user->name,
            'slug' => $user->username,
        ]);
        StreamKey::generateForChannel($channel);

        // Incorrect password fails
        $failResponse = $this->actingAs($user)->postJson('/dashboard/reveal-key', [
            'password' => 'wrongpassword',
        ]);
        $failResponse->assertStatus(403);

        // Correct password succeeds
        $successResponse = $this->actingAs($user)->postJson('/dashboard/reveal-key', [
            'password' => 'secretpassword',
        ]);
        $successResponse->assertStatus(200);
        $this->assertStringStartsWith('live_', $successResponse->json('stream_key'));
    }
}
