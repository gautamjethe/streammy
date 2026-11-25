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
