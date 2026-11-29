<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Channel;
use App\Models\ChannelSchedule;
use App\Models\Stream;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class NewFeaturesTest extends TestCase
{
    use RefreshDatabase;

    public function test_can_watch_stream_by_unique_id(): void
    {
        $user = User::factory()->create(['username' => 'creator1']);
        $channel = Channel::create([
            'user_id' => $user->id,
            'name' => 'Creator 1',
            'slug' => 'creator1',
            'is_live' => true,
        ]);

        $stream = Stream::create([
            'channel_id' => $channel->id,
            'title' => 'Direct Unique ID Stream',
            'is_live' => true,
            'language' => 'en',
            'visibility' => 'public',
        ]);

        $this->assertNotNull($stream->unique_id);
        $this->assertEquals(8, strlen($stream->unique_id));

        $response = $this->get("/stream/{$stream->unique_id}");
        $response->assertStatus(200);
    }

    public function test_streamer_can_view_my_streams_and_schedule(): void
    {
        $user = User::factory()->create(['username' => 'streamer_pro', 'role' => 'streamer']);
        $channel = Channel::create([
            'user_id' => $user->id,
            'name' => 'Streamer Pro',
            'slug' => 'streamer_pro',
        ]);

        $response = $this->actingAs($user)->get('/dashboard/streams');
        $response->assertStatus(200);

        $scheduleResponse = $this->actingAs($user)->get('/dashboard/schedule');
        $scheduleResponse->assertStatus(200);
    }

    public function test_streamer_can_add_and_delete_schedule_slot(): void
    {
        $user = User::factory()->create(['username' => 'streamer_sched', 'role' => 'streamer']);
        $channel = Channel::create([
            'user_id' => $user->id,
            'name' => 'Streamer Sched',
            'slug' => 'streamer_sched',
        ]);

        $category = Category::create([
            'name' => 'Apex Legends',
            'slug' => 'apex-legends',
            'icon' => 'Gamepad2',
            'is_visible' => true,
        ]);

        $addResponse = $this->actingAs($user)->post('/dashboard/schedule', [
            'day_of_week' => 'tuesday',
            'start_time' => '19:00',
            'end_time' => '23:00',
            'title' => 'Apex Ranked Grind',
            'category_id' => $category->id,
            'is_active' => true,
        ]);

        $addResponse->assertRedirect();
        $this->assertDatabaseHas('channel_schedules', [
            'channel_id' => $channel->id,
            'day_of_week' => 'tuesday',
            'start_time' => '19:00',
            'title' => 'Apex Ranked Grind',
        ]);

        $slot = ChannelSchedule::where('channel_id', $channel->id)->first();
        $delResponse = $this->actingAs($user)->delete("/dashboard/schedule/{$slot->id}");
        $delResponse->assertRedirect();
        $this->assertDatabaseMissing('channel_schedules', ['id' => $slot->id]);
    }

    public function test_admin_can_suspend_and_delete_user(): void
    {
        $admin = User::factory()->create(['username' => 'admin_user', 'role' => 'admin']);
        $victim = User::factory()->create(['username' => 'bad_actor', 'role' => 'viewer', 'is_suspended' => false]);

        $suspendResponse = $this->actingAs($admin)->post("/admin/users/{$victim->id}/suspend");
        $suspendResponse->assertRedirect();
        $this->assertDatabaseHas('users', [
            'id' => $victim->id,
            'is_suspended' => true,
        ]);

        $deleteResponse = $this->actingAs($admin)->delete("/admin/users/{$victim->id}");
        $deleteResponse->assertRedirect();
        $this->assertDatabaseMissing('users', ['id' => $victim->id]);
    }

    public function test_image_upload_endpoint(): void
    {
        Storage::fake('public');

        $file = UploadedFile::fake()->image('avatar.jpg', 400, 400);

        $response = $this->postJson('/api/upload/image', [
            'image' => $file,
            'type' => 'avatar',
        ]);

        $response->assertStatus(200);
        $response->assertJson([
            'success' => true,
        ]);
        $this->assertArrayHasKey('url', $response->json());
    }

    public function test_can_watch_recording_by_unique_id(): void
    {
        $user = User::factory()->create(['username' => 'vod_creator']);
        $channel = Channel::create([
            'user_id' => $user->id,
            'name' => 'Vod Creator',
            'slug' => 'vod_creator',
        ]);
        $stream = Stream::create([
            'channel_id' => $channel->id,
            'title' => 'Stream With VOD',
            'is_live' => false,
        ]);

        $recording = \App\Models\Recording::create([
            'stream_id' => $stream->id,
            'channel_id' => $channel->id,
            'title' => 'Full Broadcast Replay',
            'video_url' => 'https://stream.example.com/vod/sample.m3u8',
            'status' => 'ready',
            'visibility' => 'public',
        ]);

        $this->assertNotNull($recording->unique_id);
        $this->assertEquals(8, strlen($recording->unique_id));

        // Direct unique-id watch page returns 200 OK
        $response = $this->get("/videos/{$recording->unique_id}");
        $response->assertStatus(200);

        // Numeric ID redirects to the unique-id URL
        $numericResponse = $this->get("/videos/{$recording->id}");
        $numericResponse->assertRedirect("/videos/{$recording->unique_id}");
    }

    public function test_streamer_can_schedule_youtube_style_stream_and_start_it(): void
    {
        $user = User::factory()->create(['username' => 'scheduler_user', 'role' => 'streamer']);
        $channel = Channel::create([
            'user_id' => $user->id,
            'name' => 'Scheduler User',
            'slug' => 'scheduler_user',
        ]);

        // Schedule future stream
        $scheduleResponse = $this->actingAs($user)->post('/dashboard/schedule-stream', [
            'title' => 'Scheduled Minecraft Championship',
            'language' => 'en',
            'visibility' => 'public',
            'recording_enabled' => true,
            'scheduled_for' => now()->addDays(2)->format('Y-m-d H:i:s'),
        ]);

        $scheduleResponse->assertRedirect();
        $stream = Stream::where('channel_id', $channel->id)->where('is_scheduled', true)->first();
        $this->assertNotNull($stream);
        $this->assertNotNull($stream->unique_id);
        $this->assertFalse($stream->is_live);
        $this->assertTrue($stream->is_scheduled);

        // Viewers can visit the scheduled stream page with waiting room
        $watchResponse = $this->get("/stream/{$stream->unique_id}");
        $watchResponse->assertStatus(200);

        // Streamer goes live on this exact scheduled stream
        $startResponse = $this->actingAs($user)->post("/dashboard/streams/{$stream->id}/start");
        $startResponse->assertRedirect("/stream/{$stream->unique_id}");

        $stream->refresh();
        $this->assertTrue($stream->is_live);
        $this->assertFalse($stream->is_scheduled);
    }

    public function test_recording_enabled_flag_controls_vod_creation_on_stream_end(): void
    {
        $user = User::factory()->create(['username' => 'recorder_user', 'role' => 'streamer']);
        $channel = Channel::create([
            'user_id' => $user->id,
            'name' => 'Recorder User',
            'slug' => 'recorder_user',
            'is_live' => true,
        ]);

        // Stream 1 with recording_enabled = true
        $streamWithRec = Stream::create([
            'channel_id' => $channel->id,
            'title' => 'Stream With Recording ON',
            'is_live' => true,
            'started_at' => now()->subMinutes(5),
            'recording_enabled' => true,
        ]);
        $channel->update(['current_stream_id' => $streamWithRec->id]);

        $this->actingAs($user)->post('/dashboard/stream/end');

        // Ending the stream never invents a VOD: only a real recording file reported by MediaMTX does
        $this->assertDatabaseMissing('recordings', ['channel_id' => $channel->id]);

        // MediaMTX finished writing the recording file -> VOD is created and the file is kept
        $this->postJson('/api/mediamtx/recording-complete', [
            'channel' => 'recorder_user_1080',
            'stream_id' => 0,
            'file_path' => '/var/lib/mediamtx/recordings/recorder_user_1080/2026-11-29_13-00-00-000000.mp4',
            'duration_seconds' => 125,
            'file_size_bytes' => 4200000,
        ])->assertOk()->assertJson(['keep' => true]);

        $recording = \App\Models\Recording::where('channel_id', $channel->id)->first();
        $this->assertNotNull($recording);
        $this->assertEquals($streamWithRec->id, $recording->stream_id);
        $this->assertEquals(125, $recording->duration_seconds);
        $this->assertEquals(4200000, $recording->file_size_bytes);
        $this->assertStringEndsWith(
            '/vod/recorder_user_1080/2026-11-29_13-00-00-000000.mp4',
            $recording->video_url
        );

        // Reporting the same file again does not duplicate the VOD
        $this->postJson('/api/mediamtx/recording-complete', [
            'channel' => 'recorder_user_1080',
            'file_path' => '/var/lib/mediamtx/recordings/recorder_user_1080/2026-11-29_13-00-00-000000.mp4',
        ])->assertOk();
        $this->assertEquals(1, \App\Models\Recording::where('channel_id', $channel->id)->count());

        // Stream 2 with recording_enabled = false -> file is discarded, no VOD
        $channel->update(['is_live' => true]);
        $streamWithoutRec = Stream::create([
            'channel_id' => $channel->id,
            'title' => 'Stream With Recording OFF',
            'is_live' => true,
            'started_at' => now()->addSecond(),
            'recording_enabled' => false,
        ]);
        $channel->update(['current_stream_id' => $streamWithoutRec->id]);

        $this->travel(2)->seconds();
        $this->postJson('/api/mediamtx/recording-complete', [
            'channel' => 'recorder_user_1080',
            'file_path' => '/var/lib/mediamtx/recordings/recorder_user_1080/2026-11-29_14-00-00-000000.mp4',
            'duration_seconds' => 60,
            'file_size_bytes' => 1000,
        ])->assertOk()->assertJson(['keep' => false]);

        $this->assertDatabaseMissing('recordings', ['stream_id' => $streamWithoutRec->id]);
    }

    public function test_recording_webhook_requires_the_shared_secret_when_configured(): void
    {
        config(['services.mediamtx.webhook_secret' => 'top-secret']);

        $payload = [
            'channel' => 'nobody_1080',
            'file_path' => '/var/lib/mediamtx/recordings/nobody_1080/a.mp4',
        ];

        $this->postJson('/api/mediamtx/recording-complete', $payload)->assertStatus(401);
        $this->postJson('/api/mediamtx/recording-complete', $payload, ['X-Webhook-Secret' => 'wrong'])->assertStatus(401);
        $this->postJson('/api/mediamtx/recording-complete', $payload, ['X-Webhook-Secret' => 'top-secret'])
            ->assertOk()
            ->assertJson(['keep' => false]);
    }

    public function test_obs_start_selects_earliest_scheduled_stream_when_multiple_are_scheduled(): void
    {
        $user = User::factory()->create(['username' => 'scheduler_streamer', 'role' => 'streamer']);
        $channel = Channel::create([
            'user_id' => $user->id,
            'name' => 'Scheduler Channel',
            'slug' => 'scheduler_streamer',
            'is_live' => false,
        ]);
        $rawKey = \App\Models\StreamKey::generateForChannel($channel);

        // Schedule Stream 1 for 1 hour from now
        $stream1 = Stream::create([
            'channel_id' => $channel->id,
            'title' => 'First Scheduled Stream (Earlier)',
            'is_live' => false,
            'is_scheduled' => true,
            'scheduled_for' => now()->addHour(),
        ]);

        // Schedule Stream 2 for 5 hours from now
        $stream2 = Stream::create([
            'channel_id' => $channel->id,
            'title' => 'Second Scheduled Stream (Later)',
            'is_live' => false,
            'is_scheduled' => true,
            'scheduled_for' => now()->addHours(5),
        ]);

        // Broadcaster clicks "Start Streaming" in OBS without manually picking a stream in the dashboard
        $response = $this->postJson('/api/mediamtx/auth', [
            'action' => 'publish',
            'path' => 'scheduler_streamer_1080',
            'password' => $rawKey,
            'protocol' => 'rtmp',
            'ip' => '127.0.0.1',
        ]);

        $response->assertStatus(200);

        // Stream 1 (earlier) went LIVE automatically
        $stream1->refresh();
        $this->assertTrue($stream1->is_live);
        $this->assertFalse($stream1->is_scheduled);

        // Stream 2 (later) remains scheduled and waiting
        $stream2->refresh();
        $this->assertFalse($stream2->is_live);
        $this->assertTrue($stream2->is_scheduled);

        // Channel points to Stream 1
        $channel->refresh();
        $this->assertTrue($channel->is_live);
        $this->assertEquals($stream1->id, $channel->current_stream_id);
        $this->assertEquals('First Scheduled Stream (Earlier)', $channel->title);
    }

    public function test_cannot_create_or_schedule_stream_when_already_scheduled_or_live(): void
    {
        $user = User::factory()->create(['username' => 'single_streamer', 'role' => 'streamer']);
        $channel = Channel::create([
            'user_id' => $user->id,
            'name' => 'Single Streamer',
            'slug' => 'single_streamer',
            'is_live' => false,
        ]);

        // 1. Schedule first stream -> SUCCESS
        $response1 = $this->actingAs($user)->post('/dashboard/schedule-stream', [
            'title' => 'Scheduled Broadcast 1',
            'language' => 'en',
            'visibility' => 'public',
            'recording_enabled' => true,
            'scheduled_for' => now()->addDay()->toDateTimeString(),
        ]);
        $response1->assertSessionHas('success');
        $this->assertDatabaseHas('streams', ['title' => 'Scheduled Broadcast 1', 'is_scheduled' => true]);

        // 2. Try to schedule second stream while first is pending -> FAILS
        $response2 = $this->actingAs($user)->post('/dashboard/schedule-stream', [
            'title' => 'Scheduled Broadcast 2',
            'language' => 'en',
            'visibility' => 'public',
            'recording_enabled' => true,
            'scheduled_for' => now()->addDays(2)->toDateTimeString(),
        ]);
        $response2->assertSessionHasErrors(['title']);
        $this->assertDatabaseMissing('streams', ['title' => 'Scheduled Broadcast 2']);

        // 3. Try to configure a new instant stream while one is scheduled -> FAILS
        $response3 = $this->actingAs($user)->post('/dashboard/create-stream', [
            'title' => 'Instant Stream Creation Attempt',
            'language' => 'en',
            'visibility' => 'public',
            'recording_enabled' => true,
        ]);
        $response3->assertSessionHasErrors(['title']);

        // 4. Start the scheduled stream (it is now LIVE)
        $scheduledStream = Stream::where('channel_id', $channel->id)->where('is_scheduled', true)->first();
        $this->actingAs($user)->post("/dashboard/streams/{$scheduledStream->id}/start");

        $channel->refresh();
        $this->assertTrue($channel->is_live);

        // 5. While LIVE, try to schedule another stream -> FAILS
        $response4 = $this->actingAs($user)->post('/dashboard/schedule-stream', [
            'title' => 'Stream While Live Attempt',
            'language' => 'en',
            'visibility' => 'public',
            'recording_enabled' => true,
            'scheduled_for' => now()->addDays(3)->toDateTimeString(),
        ]);
        $response4->assertSessionHasErrors(['title']);

        // 6. End the stream
        $this->actingAs($user)->post('/dashboard/stream/end');
        $channel->refresh();
        $this->assertFalse($channel->is_live);

        // 7. Now that live stream has finished, scheduling a new stream succeeds!
        $response5 = $this->actingAs($user)->post('/dashboard/schedule-stream', [
            'title' => 'New Stream After Previous Ended',
            'language' => 'en',
            'visibility' => 'public',
            'recording_enabled' => true,
            'scheduled_for' => now()->addDays(4)->toDateTimeString(),
        ]);
        $response5->assertSessionHas('success');
        $this->assertDatabaseHas('streams', ['title' => 'New Stream After Previous Ended', 'is_scheduled' => true]);
    }

    public function test_queue_worker_and_scheduled_job_auto_activates_due_stream(): void
    {
        $user = User::factory()->create(['username' => 'queue_streamer', 'role' => 'streamer']);
        $channel = Channel::create([
            'user_id' => $user->id,
            'name' => 'Queue Channel',
            'slug' => 'queue_streamer',
            'is_live' => false,
        ]);

        // Create a scheduled stream whose scheduled time has now passed (e.g. 5 minutes ago)
        $stream = Stream::create([
            'channel_id' => $channel->id,
            'title' => 'Scheduled Stream Auto Live',
            'is_live' => false,
            'is_scheduled' => true,
            'scheduled_for' => now()->subMinutes(5),
        ]);

        // Run the queued job directly
        (new \App\Jobs\GoLiveScheduledStreamJob($stream->id))->handle();

        $stream->refresh();
        $channel->refresh();

        $this->assertTrue($stream->is_live);
        $this->assertFalse($stream->is_scheduled);
        $this->assertTrue($channel->is_live);
        $this->assertEquals($stream->id, $channel->current_stream_id);
        $this->assertEquals('Scheduled Stream Auto Live', $channel->title);

        // Also test the artisan command
        $channel2 = Channel::create([
            'user_id' => User::factory()->create()->id,
            'name' => 'Command Channel',
            'slug' => 'command_channel',
            'is_live' => false,
        ]);
        $stream2 = Stream::create([
            'channel_id' => $channel2->id,
            'title' => 'Artisan Command Stream',
            'is_live' => false,
            'is_scheduled' => true,
            'scheduled_for' => now()->subMinute(),
        ]);

        $this->artisan('streams:activate-due')->assertExitCode(0);

        $stream2->refresh();
        $this->assertTrue($stream2->is_live);
        $this->assertFalse($stream2->is_scheduled);
    }
}
