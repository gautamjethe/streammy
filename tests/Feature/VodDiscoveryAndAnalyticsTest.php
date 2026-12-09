<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Channel;
use App\Models\ChatMessage;
use App\Models\Recording;
use App\Models\Stream;
use App\Models\StreamAnalytic;
use App\Models\User;
use App\Models\ViewerSession;
use App\Services\MediaMtxService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class VodDiscoveryAndAnalyticsTest extends TestCase
{
    use RefreshDatabase;

    private User $owner;
    private Channel $channel;

    protected function setUp(): void
    {
        parent::setUp();
        Notification::fake();
        $this->owner = User::factory()->create(['role' => 'streamer']);
        $this->channel = Channel::create(['user_id' => $this->owner->id, 'name' => 'Vods', 'slug' => 'vods']);
    }

    /* ------------------------------------------------- Chapters & chat replay */

    public function test_category_changes_while_live_become_chapters(): void
    {
        $fps = Category::create(['name' => 'Shooter', 'slug' => 'shooter']);
        $chill = Category::create(['name' => 'Just Chatting', 'slug' => 'just-chatting']);

        $stream = Stream::create(['channel_id' => $this->channel->id, 'title' => 'Day', 'category_id' => $fps->id]);
        $stream->update(['is_live' => true, 'started_at' => now()]);
        $this->travel(30)->minutes();
        $stream->update(['category_id' => $chill->id]);

        $this->assertSame(['Shooter', 'Just Chatting'], $stream->chapters()->pluck('title')->all());
    }

    public function test_recording_start_is_read_from_the_mediamtx_file_name(): void
    {
        $stream = Stream::create(['channel_id' => $this->channel->id, 'title' => 'x', 'started_at' => now()]);

        // Streaming server clock in UTC, app in IST (like production)
        config(['app.timezone' => 'Asia/Kolkata']);
        $start = MediaMtxService::recordingStartTime('/var/lib/mediamtx/recordings/vods_1080/2026-12-09_14-03-22-123456.mp4', 0, $stream);
        $this->assertSame('2026-12-09 14:03:22', $start->copy()->utc()->format('Y-m-d H:i:s'), 'file name is read as UTC');
        $this->assertSame('Asia/Kolkata', $start->timezoneName, 'stored in the app timezone like other timestamps');
        $this->assertSame('2026-12-09 19:33:22', $start->format('Y-m-d H:i:s'));

        // Streaming server clock in IST
        config(['services.mediamtx.recording_timezone' => 'Asia/Kolkata', 'app.timezone' => 'UTC']);
        $start = MediaMtxService::recordingStartTime('/x/vods_1080/2026-12-09_14-03-22-1.mp4', 0, $stream);
        $this->assertSame('2026-12-09 08:33:22', $start->format('Y-m-d H:i:s'));
    }

    public function test_chat_replay_returns_messages_at_their_position_in_the_video(): void
    {
        $start = Carbon::parse('2026-12-01 20:00:00');
        $stream = Stream::create(['channel_id' => $this->channel->id, 'title' => 'VOD', 'started_at' => $start, 'ended_at' => $start->copy()->addHour()]);
        $recording = Recording::create([
            'stream_id' => $stream->id, 'channel_id' => $this->channel->id, 'title' => 'VOD', 'video_url' => 'https://x/v.mp4',
            'status' => 'ready', 'duration_seconds' => 3600, 'started_at' => $start->copy()->addSeconds(10),
        ]);
        $viewer = User::factory()->create();

        $make = function (int $secondsAfterStart, string $text, bool $deleted = false) use ($stream, $viewer, $start) {
            $m = ChatMessage::create(['stream_id' => $stream->id, 'channel_id' => $this->channel->id, 'user_id' => $viewer->id, 'message' => $text, 'is_deleted' => $deleted]);
            $m->forceFill(['created_at' => $start->copy()->addSeconds($secondsAfterStart)])->save();
        };
        $make(5, 'before the recording');
        $make(70, 'one minute in');
        $make(80, 'removed by a mod', deleted: true);
        $make(900, 'later');

        $messages = $this->getJson("/api/videos/{$recording->unique_id}/chat?from=0&to=300")->assertOk()->json('messages');

        $this->assertCount(1, $messages);
        $this->assertSame('one minute in', $messages[0]['message']);
        $this->assertSame(60, $messages[0]['offset_seconds']);

        $props = $this->get("/videos/{$recording->unique_id}")->assertOk()->viewData('page')['props'];
        $this->assertTrue($props['chatReplayAvailable']);
    }

    public function test_private_vod_chat_replay_is_private(): void
    {
        $stream = Stream::create(['channel_id' => $this->channel->id, 'title' => 'x', 'started_at' => now()]);
        $recording = Recording::create(['stream_id' => $stream->id, 'channel_id' => $this->channel->id, 'title' => 'x',
            'video_url' => 'https://x/v.mp4', 'status' => 'ready', 'visibility' => 'private']);

        $this->getJson("/api/videos/{$recording->unique_id}/chat?from=0&to=60")->assertForbidden();
        $this->actingAs($this->owner)->getJson("/api/videos/{$recording->unique_id}/chat?from=0&to=60")->assertOk();
    }

    public function test_vod_page_lists_chapters_relative_to_the_video(): void
    {
        $start = now()->subHours(2);
        $stream = Stream::create(['channel_id' => $this->channel->id, 'title' => 'x', 'started_at' => $start]);
        $stream->chapters()->create(['title' => 'Warmup', 'started_at' => $start]);
        $stream->chapters()->create(['title' => 'Ranked', 'started_at' => $start->copy()->addMinutes(20)]);
        $stream->chapters()->create(['title' => 'After the file ended', 'started_at' => $start->copy()->addMinutes(90)]);
        $recording = Recording::create(['stream_id' => $stream->id, 'channel_id' => $this->channel->id, 'title' => 'x',
            'video_url' => 'https://x/v.mp4', 'status' => 'ready', 'duration_seconds' => 3600, 'started_at' => $start]);

        $chapters = $this->get("/videos/{$recording->unique_id}")->viewData('page')['props']['chapters'];

        $this->assertSame([['title' => 'Warmup', 'offset_seconds' => 0], ['title' => 'Ranked', 'offset_seconds' => 1200]], $chapters);
    }

    /* ------------------------------------------------------------ Discovery */

    public function test_browse_filters_by_tag_ignoring_case_and_lists_live_languages(): void
    {
        Stream::create(['channel_id' => $this->channel->id, 'title' => 'Speedrun', 'is_live' => true, 'tags' => ['Speedrun', 'PB'], 'language' => 'en']);
        $other = Channel::create(['user_id' => User::factory()->create()->id, 'name' => 'Otro', 'slug' => 'otro']);
        Stream::create(['channel_id' => $other->id, 'title' => 'Charla', 'is_live' => true, 'tags' => ['Chill'], 'language' => 'es']);

        $props = $this->get('/browse?tag=speedrun')->assertOk()->viewData('page')['props'];
        $this->assertSame(['Speedrun'], array_column($props['streams']['data'], 'title'));
        $this->assertEqualsCanonicalizing(['en', 'es'], array_column($props['languages'], 'code'));
        $this->assertContains('Speedrun', array_column($props['popularTags'], 'tag'));

        $this->getJson('/api/search/suggestions?q=chill')->assertJsonPath('tags.0.tag', 'Chill');
    }

    public function test_home_recommends_streams_from_categories_the_viewer_watches(): void
    {
        $rpg = Category::create(['name' => 'RPG', 'slug' => 'rpg']);
        $racing = Category::create(['name' => 'Racing', 'slug' => 'racing']);
        $viewer = User::factory()->create();

        // Viewer watched an RPG stream for 40 minutes
        $watched = Stream::create(['channel_id' => $this->channel->id, 'title' => 'Old RPG', 'category_id' => $rpg->id]);
        ViewerSession::create(['stream_id' => $watched->id, 'session_token' => 't', 'user_id' => $viewer->id, 'watch_seconds' => 2400]);

        $rpgChannel = Channel::create(['user_id' => User::factory()->create()->id, 'name' => 'Rpg Live', 'slug' => 'rpglive']);
        $raceChannel = Channel::create(['user_id' => User::factory()->create()->id, 'name' => 'Race Live', 'slug' => 'racelive']);
        Stream::create(['channel_id' => $rpgChannel->id, 'title' => 'RPG now', 'category_id' => $rpg->id, 'is_live' => true]);
        Stream::create(['channel_id' => $raceChannel->id, 'title' => 'Race now', 'category_id' => $racing->id, 'is_live' => true, 'current_viewers' => 500]);

        $recommended = $this->actingAs($viewer)->get('/')->viewData('page')['props']['recommendedForYou'];

        $this->assertSame(['RPG now'], array_column($recommended, 'title'));
        $this->assertSame('Because you watch RPG', $recommended[0]['recommendation_reason']);

        $this->assertSame([], $this->actingAs(User::factory()->create())->get('/')->viewData('page')['props']['recommendedForYou']);
    }

    public function test_share_previews_are_in_the_server_html(): void
    {
        $stream = Stream::create(['channel_id' => $this->channel->id, 'title' => 'Big <Finals>', 'is_live' => true,
            'thumbnail_url' => 'https://img.example.com/t.jpg']);

        $html = $this->get('/stream/'.$stream->unique_id)->assertOk()->getContent();

        $this->assertStringContainsString('<meta property="og:title" content="🔴 LIVE: Big &lt;Finals&gt; - Vods">', $html);
        $this->assertStringContainsString('<meta property="og:image" content="https://img.example.com/t.jpg">', $html);
        $this->assertStringContainsString('summary_large_image', $html);
    }

    /* ------------------------------------------------------------ Analytics */

    public function test_heartbeat_tracks_watch_time_and_where_the_viewer_came_from(): void
    {
        $stream = Stream::create(['channel_id' => $this->channel->id, 'title' => 'x', 'is_live' => true, 'started_at' => now()]);

        $this->postJson("/api/streams/{$stream->id}/heartbeat", ['session_token' => 's1', 'source' => 'external:www.twitter.com']);
        $this->travel(30)->seconds();
        $this->postJson("/api/streams/{$stream->id}/heartbeat", ['session_token' => 's1', 'source' => 'home']);
        $this->travel(10)->minutes(); // laptop asleep: must not count as 10 minutes watched
        $this->postJson("/api/streams/{$stream->id}/heartbeat", ['session_token' => 's1']);
        $this->postJson("/api/streams/{$stream->id}/heartbeat", ['session_token' => 's2', 'source' => '<script>']);

        $s1 = ViewerSession::where('session_token', 's1')->first();
        $this->assertSame(30, $s1->watch_seconds);
        $this->assertSame('external:twitter.com', $s1->source, 'source is kept from the first visit');
        $this->assertSame('other', ViewerSession::where('session_token', 's2')->value('source'));
    }

    public function test_stream_analytics_page_summarises_a_broadcast(): void
    {
        $start = now()->subHour();
        $stream = Stream::create(['channel_id' => $this->channel->id, 'title' => 'Recap', 'started_at' => $start,
            'ended_at' => now(), 'peak_viewers' => 12]);
        StreamAnalytic::create(['stream_id' => $stream->id, 'channel_id' => $this->channel->id, 'viewers_count' => 8, 'recorded_at' => $start->copy()->addMinutes(5)]);
        StreamAnalytic::create(['stream_id' => $stream->id, 'channel_id' => $this->channel->id, 'viewers_count' => 12, 'recorded_at' => $start->copy()->addMinutes(6)]);
        ViewerSession::create(['stream_id' => $stream->id, 'session_token' => 'a', 'watch_seconds' => 1800, 'source' => 'home']);
        ViewerSession::create(['stream_id' => $stream->id, 'session_token' => 'b', 'watch_seconds' => 600, 'source' => 'home']);
        ViewerSession::create(['stream_id' => $stream->id, 'session_token' => 'c', 'watch_seconds' => 0, 'source' => 'external:discord.com']);
        ChatMessage::create(['stream_id' => $stream->id, 'channel_id' => $this->channel->id, 'user_id' => $this->owner->id, 'message' => 'hi']);

        $props = $this->actingAs($this->owner)->get("/dashboard/analytics/{$stream->id}")->assertOk()->viewData('page')['props'];

        $this->assertSame(10, $props['summary']['average_viewers']);
        $this->assertSame(3, $props['summary']['unique_viewers']);
        $this->assertSame(1200, $props['summary']['average_watch_seconds'], 'average over viewers who actually watched');
        $this->assertSame(1, $props['summary']['chat_messages']);
        $this->assertSame(['source' => 'home', 'viewers' => 2], $props['sources'][0]);
        $this->assertSame([5, 6], array_column($props['viewerTimeline'], 'minute'));

        // Other streamers cannot open it
        $this->actingAs(User::factory()->create())->get("/dashboard/analytics/{$stream->id}")->assertNotFound();
        $this->actingAs($this->owner)->get('/dashboard/analytics')->assertOk();
    }

    public function test_stream_health_reports_bitrate_errors_and_keyframe_interval(): void
    {
        config(['services.mediamtx.control_url' => 'http://mtx.test', 'services.mediamtx.hls_base_url' => 'https://hls.test']);
        $bytes = 1_000_000;
        $path = fn (int $inbound, int $errors) => Http::response([
            'online' => true, 'onlineTime' => now()->toIso8601String(), 'inboundBytes' => $inbound,
            'inboundFramesInError' => $errors, 'readerCount' => 3,
            'tracks2' => [['codec' => 'H264', 'codecProps' => ['width' => 1920, 'height' => 1080]]],
        ]);
        $playlist = "#EXTM3U\n".str_repeat("#EXTINF:4.000,\nseg.mp4\n", 6);

        Http::fakeSequence('mtx.test/v3/paths/get/vods_1080')->pushResponse($path($bytes, 0))->pushResponse($path($bytes + 1_000_000, 5));
        Http::fake([
            'mtx.test/v3/paths/get/*' => Http::response([], 404),
            'hls.test/*' => Http::response($playlist),
        ]);

        $first = $this->actingAs($this->owner)->getJson('/dashboard/stream-health')->assertOk();
        $this->assertTrue($first->json('live'));
        $this->assertNull($first->json('qualities.0.bitrate_kbps'), 'needs two samples');

        $this->travel(2)->seconds();
        $second = $this->actingAs($this->owner)->getJson('/dashboard/stream-health')->assertOk();

        $this->assertEqualsWithDelta(4000, $second->json('qualities.0.bitrate_kbps'), 50);
        $this->assertSame(5, $second->json('qualities.0.new_frames_in_error'));
        $this->assertSame(4.0, (float) $second->json('keyframe.seconds'));
        $warnings = implode(' | ', $second->json('warnings'));
        $this->assertStringContainsString('Keyframes arrive about every 4', $warnings);
        $this->assertStringContainsString('Not receiving 720p, 480p, 360p', $warnings);
        $this->assertStringContainsString('5 damaged frames', $warnings);
    }

    public function test_stream_health_shows_offline_not_unreachable_when_nobody_is_streaming(): void
    {
        config(['services.mediamtx.control_url' => 'http://mtx.test']);
        // MediaMTX answers 404 "path not found" for paths without a publisher
        Http::fake(['mtx.test/*' => Http::response(['status' => 'error', 'error' => 'path not found'], 404)]);

        $this->actingAs($this->owner)->getJson('/dashboard/stream-health')->assertOk()
            ->assertJsonPath('api_reachable', true)
            ->assertJsonPath('live', false);
    }

    public function test_stream_health_reports_unreachable_when_the_api_refuses_us(): void
    {
        config(['services.mediamtx.control_url' => 'http://mtx.test']);
        Http::fake(['mtx.test/*' => Http::response('Unauthorized', 401)]);

        $this->actingAs($this->owner)->getJson('/dashboard/stream-health')->assertOk()
            ->assertJsonPath('api_reachable', false);
    }

    public function test_resetting_the_stream_key_disconnects_whoever_uses_the_old_one(): void
    {
        config(['services.mediamtx.control_url' => 'http://mtx.test']);
        Http::fake([
            'mtx.test/v3/rtmp/conns/list*' => Http::response(['items' => [
                ['id' => 'leak-1', 'path' => 'vods_1080', 'state' => 'publish'],
                ['id' => 'viewer', 'path' => 'vods_1080', 'state' => 'read'],
                ['id' => 'someone-else', 'path' => 'other_1080', 'state' => 'publish'],
            ]]),
            'mtx.test/v3/rtmp/conns/kick/*' => Http::response([], 200),
        ]);
        \App\Models\StreamKey::generateForChannel($this->channel);
        $this->owner->forceFill(['password' => \Illuminate\Support\Facades\Hash::make('pw')])->save();

        $this->actingAs($this->owner)->postJson('/dashboard/regenerate-key', ['password' => 'pw'])
            ->assertOk()->assertJson(['publishers_disconnected' => 1]);

        Http::assertSent(fn ($request) => str_ends_with($request->url(), '/v3/rtmp/conns/kick/leak-1'));
        Http::assertNotSent(fn ($request) => str_contains($request->url(), 'kick/someone-else'));
        Notification::assertSentTo($this->owner, \App\Notifications\StreamKeyWasReset::class);
    }
}
