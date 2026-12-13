<?php

namespace Tests\Feature;

use App\Models\Channel;
use App\Models\Stream;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class WatchPageTest extends TestCase
{
    use RefreshDatabase;

    private const EMPTY_QUALITIES = ['1080p' => '', '720p' => '', '480p' => '', '360p' => ''];

    private function channel(): Channel
    {
        $owner = User::factory()->create(['username' => 'owner']);

        return Channel::create(['user_id' => $owner->id, 'name' => 'Owner', 'slug' => 'owner']);
    }

    private function makeStream(Channel $channel, array $overrides = []): Stream
    {
        return Stream::create(array_merge([
            'channel_id' => $channel->id,
            'title' => 'Show',
            'language' => 'en',
            'visibility' => 'public',
            'is_live' => false,
        ], $overrides));
    }

    private function props(Stream $stream): array
    {
        return $this->get('/stream/'.$stream->unique_id)->assertOk()->viewData('page')['props'];
    }

    public function test_an_ended_stream_does_not_get_the_live_feed_of_another_stream_on_the_channel(): void
    {
        $channel = $this->channel();
        $ended = $this->makeStream($channel, ['started_at' => now()->subHours(2), 'ended_at' => now()->subHour()]);
        $live = $this->makeStream($channel, ['is_live' => true, 'started_at' => now()]);
        Channel::whereKey($channel->id)->update(['is_live' => true, 'current_stream_id' => $live->id]);

        $this->assertSame(self::EMPTY_QUALITIES, $this->props($ended)['qualities']);

        // The stream that is really live still gets the playlist
        $this->assertStringEndsWith('/owner_1080/index.m3u8', $this->props($live)['qualities']['1080p']);
    }

    public function test_an_upcoming_stream_does_not_get_the_live_feed_of_another_stream_on_the_channel(): void
    {
        $channel = $this->channel();
        $upcoming = $this->makeStream($channel, ['is_scheduled' => true, 'scheduled_for' => now()->addDay()]);
        $live = $this->makeStream($channel, ['is_live' => true, 'started_at' => now()]);
        Channel::whereKey($channel->id)->update(['is_live' => true, 'current_stream_id' => $live->id]);

        $this->assertSame(self::EMPTY_QUALITIES, $this->props($upcoming)['qualities']);
    }

    public function test_an_ended_stream_gets_no_feed_even_when_the_channel_is_offline(): void
    {
        $channel = $this->channel();
        $ended = $this->makeStream($channel, ['started_at' => now()->subHours(2), 'ended_at' => now()->subHour()]);

        $this->assertSame(self::EMPTY_QUALITIES, $this->props($ended)['qualities']);
    }

    public function test_a_stream_waiting_for_obs_still_gets_the_feed_when_nothing_else_is_live(): void
    {
        $channel = $this->channel();
        $pending = $this->makeStream($channel);

        $this->assertStringEndsWith('/owner_1080/index.m3u8', $this->props($pending)['qualities']['1080p']);
    }

    public function test_viewers_waiting_for_a_scheduled_stream_are_counted_but_not_as_views(): void
    {
        $stream = $this->makeStream($this->channel(), ['is_scheduled' => true, 'scheduled_for' => now()->addHour()]);

        // Two people open the waiting room: each heartbeat returns the current waiting count
        $this->postJson("/api/streams/{$stream->id}/heartbeat", ['session_token' => 'viewer-a'])
            ->assertOk()->assertJson(['current_viewers' => 1]);
        $this->postJson("/api/streams/{$stream->id}/heartbeat", ['session_token' => 'viewer-b'])
            ->assertOk()->assertJson(['current_viewers' => 2]);
        // A repeat heartbeat from the same person doesn't count twice
        $this->postJson("/api/streams/{$stream->id}/heartbeat", ['session_token' => 'viewer-a'])
            ->assertOk()->assertJson(['current_viewers' => 2]);

        // Waiting isn't watching: no views and no live peak yet
        $stream->refresh();
        $this->assertSame(2, $stream->current_viewers);
        $this->assertSame(0, (int) $stream->total_views);
        $this->assertSame(0, (int) $stream->peak_viewers);

        // The page starts with the waiting count (shown as "2 waiting")
        $props = $this->props($stream);
        $this->assertTrue((bool) $props['stream']['is_scheduled']);
        $this->assertSame(2, $props['stream']['current_viewers']);
    }

    public function test_viewers_waiting_for_obs_are_counted_and_become_one_view_each_when_it_goes_live(): void
    {
        $stream = $this->makeStream($this->channel());
        $beat = fn (string $token) => $this->postJson("/api/streams/{$stream->id}/heartbeat", ['session_token' => $token])->assertOk();

        $beat('viewer-a')->assertJson(['current_viewers' => 1]);
        $beat('viewer-b')->assertJson(['current_viewers' => 2]);
        $this->assertSame(0, (int) $stream->fresh()->total_views);

        $this->travel(20)->seconds();
        $stream->fresh()->update(['is_live' => true, 'started_at' => now()]);
        $this->travel(10)->seconds();

        $beat('viewer-a');
        $beat('viewer-b');
        $this->travel(30)->seconds();
        $beat('viewer-a');   // still the same view
        $beat('viewer-c');   // arrived after the start

        $this->assertSame(3, (int) $stream->fresh()->total_views);
    }
}
