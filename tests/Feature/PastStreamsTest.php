<?php

namespace Tests\Feature;

use App\Models\Channel;
use App\Models\Recording;
use App\Models\Stream;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PastStreamsTest extends TestCase
{
    use RefreshDatabase;

    private Channel $channel;

    protected function setUp(): void
    {
        parent::setUp();
        $owner = User::factory()->create(['role' => 'streamer']);
        $this->channel = Channel::create(['user_id' => $owner->id, 'name' => 'Arena', 'slug' => 'arena']);
    }

    private function endedStream(string $title, int $views, array $extra = []): Stream
    {
        return Stream::create(array_merge([
            'channel_id' => $this->channel->id, 'title' => $title, 'is_live' => false, 'visibility' => 'public',
            'started_at' => now()->subDays(3), 'ended_at' => now()->subDays(3)->addHour(), 'total_views' => $views,
        ], $extra));
    }

    private function recording(Stream $stream, string $title, int $views, string $visibility = 'public'): Recording
    {
        return Recording::create([
            'stream_id' => $stream->id, 'channel_id' => $this->channel->id, 'title' => $title,
            'video_url' => '/v.mp4', 'duration_seconds' => 5400, 'status' => 'ready',
            'visibility' => $visibility, 'views_count' => $views,
        ]);
    }

    public function test_home_lists_top_past_streams_by_views(): void
    {
        $recorded = $this->endedStream('Recorded raid', 10);
        $this->recording($recorded, 'Raid replay', 500);
        $this->endedStream('Speedrun night', 900);                       // no recording: links to the stream
        $this->endedStream('Hidden one', 5000, ['visibility' => 'private']);
        $this->recording($this->endedStream('Private vod', 1), 'Secret vod', 9000, 'private');
        $this->endedStream('Still live', 7000, ['is_live' => true, 'ended_at' => null]);

        $top = $this->get('/')->assertOk()->viewData('page')['props']['topPastStreams'];

        $this->assertSame(['Speedrun night', 'Raid replay'], array_column($top, 'title'));
        $this->assertSame('stream', $top[0]['type']);
        $this->assertStringStartsWith('/stream/', $top[0]['href']);
        $this->assertSame(3600, $top[0]['duration_seconds']);
        $this->assertSame('recording', $top[1]['type']);
        $this->assertStringStartsWith('/videos/', $top[1]['href']);
        $this->assertSame('Arena', $top[1]['channel']['name']);
    }

    public function test_browse_search_includes_matching_past_streams(): void
    {
        $this->recording($this->endedStream('Boss rush', 3), 'Boss rush replay', 40);
        $this->endedStream('Boss fight practice', 20);
        $this->endedStream('Cooking stream', 99);

        $props = $this->get('/browse?q=boss')->assertOk()->viewData('page')['props'];
        $this->assertSame(['Boss rush replay', 'Boss fight practice'], array_column($props['pastResults'], 'title'));

        // Channel name matches too; LIKE wildcards in the term are literal
        $this->assertCount(3, $this->get('/browse?q=arena')->viewData('page')['props']['pastResults']);
        $this->assertSame([], $this->get('/browse?q=%25')->viewData('page')['props']['pastResults']);

        // No search, no past results
        $this->assertSame([], $this->get('/browse')->viewData('page')['props']['pastResults']);
    }
}
