<?php

namespace Tests\Feature;

use App\Models\Channel;
use App\Models\Stream;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AnalyticsTest extends TestCase
{
    use RefreshDatabase;

    private function liveStream(): Stream
    {
        $user = User::factory()->create(['username' => 'analyst']);
        $channel = Channel::create(['user_id' => $user->id, 'name' => 'Analyst', 'slug' => 'analyst', 'is_live' => true]);

        return Stream::create(['channel_id' => $channel->id, 'title' => 'Live', 'is_live' => true]);
    }

    public function test_each_new_viewer_session_counts_as_one_view(): void
    {
        $stream = $this->liveStream();

        $this->postJson("/api/streams/{$stream->id}/heartbeat", ['session_token' => 'viewer-a'])->assertOk();
        $this->postJson("/api/streams/{$stream->id}/heartbeat", ['session_token' => 'viewer-a'])->assertOk();
        $this->postJson("/api/streams/{$stream->id}/heartbeat", ['session_token' => 'viewer-b'])->assertOk();

        $stream->refresh();
        $this->assertEquals(2, $stream->total_views);
        $this->assertEquals(2, $stream->peak_viewers);
    }

    public function test_dashboard_chart_has_no_invented_numbers(): void
    {
        $user = User::factory()->create(['role' => 'streamer']);
        $channel = Channel::create(['user_id' => $user->id, 'name' => 'Analyst', 'slug' => 'analyst']);
        $old = Stream::create([
            'channel_id' => $channel->id,
            'title' => 'Old stream',
            'is_live' => false,
            'peak_viewers' => 500,
            'total_views' => 900,
            'started_at' => now()->subDays(30),
            'ended_at' => now()->subDays(30)->addHour(),
        ]);
        // created_at is not mass-assignable, so set it directly
        \Illuminate\Support\Facades\DB::table('streams')->where('id', $old->id)
            ->update(['created_at' => now()->subDays(30)]);

        $response = $this->actingAs($user)->get('/dashboard');
        $response->assertOk();

        $chart = collect($response->viewData('page')['props']['chartData']);
        $this->assertCount(7, $chart);
        // The stream is 30 days old, outside the 7-day window, so every day must be zero
        $this->assertEquals(0, $chart->sum('viewers'));
        $this->assertEquals(0, $chart->sum('hours'));
        $this->assertEquals(900, $response->viewData('page')['props']['stats']['totalViews']);
    }
}
