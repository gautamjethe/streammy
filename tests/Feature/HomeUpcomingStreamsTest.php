<?php

namespace Tests\Feature;

use App\Models\Channel;
use App\Models\Stream;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class HomeUpcomingStreamsTest extends TestCase
{
    use RefreshDatabase;

    private function makeStream(string $slug, array $overrides = []): Stream
    {
        $owner = User::factory()->create(['username' => $slug]);
        $channel = Channel::create(['user_id' => $owner->id, 'name' => ucfirst($slug), 'slug' => $slug]);

        return Stream::create(array_merge([
            'channel_id' => $channel->id,
            'title' => "{$slug} show",
            'language' => 'en',
            'visibility' => 'public',
            'is_live' => false,
        ], $overrides));
    }

    public function test_the_homepage_lists_upcoming_streams_soonest_first_without_live_ended_or_private_ones(): void
    {
        $later = $this->makeStream('later', ['is_scheduled' => true, 'scheduled_for' => now()->addDays(2)]);
        $soon = $this->makeStream('soon', ['is_scheduled' => true, 'scheduled_for' => now()->addHour()]);

        $this->makeStream('live', ['is_live' => true, 'started_at' => now()]);
        $this->makeStream('ended', [
            'is_scheduled' => true,
            'scheduled_for' => now()->addHour(),
            'ended_at' => now(),
        ]);
        $this->makeStream('hidden', [
            'is_scheduled' => true,
            'scheduled_for' => now()->addHour(),
            'visibility' => 'private',
        ]);
        $this->makeStream('plain'); // not scheduled at all

        $props = $this->get('/')->assertOk()->viewData('page')['props'];

        $this->assertSame(
            [$soon->id, $later->id],
            collect($props['upcomingStreams'])->pluck('id')->all(),
        );
    }

    public function test_the_homepage_has_no_upcoming_streams_when_nothing_is_scheduled(): void
    {
        $this->makeStream('live', ['is_live' => true, 'started_at' => now()]);

        $props = $this->get('/')->assertOk()->viewData('page')['props'];

        $this->assertCount(0, $props['upcomingStreams']);
    }
}
