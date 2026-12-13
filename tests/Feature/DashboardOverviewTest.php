<?php

namespace Tests\Feature;

use App\Models\Channel;
use App\Models\ChatMessage;
use App\Models\Stream;
use App\Models\User;
use App\Models\ViewerSession;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class DashboardOverviewTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['services.mediamtx.control_url' => 'http://media.test:9997']);
    }

    public function test_overview_reports_period_stats_peaks_and_recent_streams(): void
    {
        Http::fake();
        $owner = User::factory()->create(['role' => 'streamer']);
        $channel = Channel::create(['user_id' => $owner->id, 'name' => 'Arena', 'slug' => 'arena']);

        // This period: a 2 hour stream watched for 4 hours in total => 2 average viewers
        $recent = Stream::create([
            'channel_id' => $channel->id, 'title' => 'Recent', 'is_live' => false,
            'started_at' => now()->subDays(2), 'ended_at' => now()->subDays(2)->addHours(2), 'peak_viewers' => 9,
        ]);
        ViewerSession::create(['stream_id' => $recent->id, 'session_token' => 'a', 'watch_seconds' => 4 * 3600, 'last_heartbeat_at' => now()]);
        ChatMessage::create(['stream_id' => $recent->id, 'channel_id' => $channel->id, 'user_id' => $owner->id, 'message' => 'hi']);

        // Previous period (31 to 60 days ago): 1 average viewer
        $older = Stream::create([
            'channel_id' => $channel->id, 'title' => 'Older', 'is_live' => false,
            'started_at' => now()->subDays(40), 'ended_at' => now()->subDays(40)->addHour(), 'peak_viewers' => 4,
        ]);
        ViewerSession::create(['stream_id' => $older->id, 'session_token' => 'b', 'watch_seconds' => 3600, 'last_heartbeat_at' => now()]);

        // A follower gained during the recent stream
        $fan = User::factory()->create();
        $channel->followers()->attach($fan->id, ['created_at' => now()->subDays(2)->addHour(), 'updated_at' => now()]);

        $props = $this->actingAs($owner)->get('/dashboard')->assertOk()->viewData('page')['props'];

        $this->assertSame(30, $props['range']);
        $this->assertSame(2, $props['periodStats']['current']['avg_viewers']);
        $this->assertEquals(4.0, $props['periodStats']['current']['watch_hours']);
        $this->assertSame(1, $props['periodStats']['current']['chat_messages']);
        $this->assertSame(1, $props['periodStats']['current']['new_followers']);
        $this->assertSame(1, $props['periodStats']['previous']['avg_viewers']);

        // Oldest first in the chart, newest first in the table
        $this->assertSame(['Older', 'Recent'], array_column($props['peakSeries'], 'title'));
        $this->assertSame('Recent', $props['streamRows'][0]['title']);
        $this->assertSame(7200, $props['streamRows'][0]['duration_seconds']);
        $this->assertSame(1, $props['streamRows'][0]['new_followers']);

        // 7 day range drops the older comparison stream; bad values fall back to 30
        $this->assertSame(7, $this->get('/dashboard?range=7')->viewData('page')['props']['range']);
        $this->assertSame(30, $this->get('/dashboard?range=12')->viewData('page')['props']['range']);
    }

    public function test_media_server_status_uses_the_configured_control_url(): void
    {
        $owner = User::factory()->create(['role' => 'streamer']);
        Channel::create(['user_id' => $owner->id, 'name' => 'Arena', 'slug' => 'arena']);
        $up = true;
        Http::fake(function () use (&$up) {
            return $up ? Http::response(['items' => []]) : throw new \Illuminate\Http\Client\ConnectionException('timed out');
        });
        $connected = fn () => $this->actingAs($owner)->get('/dashboard')->assertOk()->viewData('page')['props']['mediaMtxStatus']['connected'];

        $this->assertTrue($connected());
        Http::assertSent(fn ($request) => str_starts_with($request->url(), 'http://media.test:9997/'));

        $up = false;
        $this->assertFalse($connected());
    }
}
