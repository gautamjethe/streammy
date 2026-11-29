<?php

namespace Tests\Feature;

use App\Models\Channel;
use App\Models\Recording;
use App\Models\Stream;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ChannelPageTest extends TestCase
{
    use RefreshDatabase;

    public function test_channel_page_lists_unrecorded_past_streams_with_descriptions_and_bio(): void
    {
        $user = User::factory()->create(['username' => 'bio_user', 'bio' => 'I play competitive shooters.']);
        $channel = Channel::create(['user_id' => $user->id, 'name' => 'Bio User', 'slug' => 'bio_user']);

        $unrecorded = Stream::create([
            'channel_id' => $channel->id,
            'title' => 'Ranked grind',
            'description' => 'Pushing to Diamond tonight.',
            'visibility' => 'public',
            'is_live' => false,
            'started_at' => now()->subHours(3),
            'ended_at' => now()->subHours(2),
        ]);

        $recorded = Stream::create([
            'channel_id' => $channel->id,
            'title' => 'Recorded one',
            'visibility' => 'public',
            'is_live' => false,
            'started_at' => now()->subDay(),
            'ended_at' => now()->subDay()->addHour(),
        ]);
        Recording::create([
            'stream_id' => $recorded->id,
            'channel_id' => $channel->id,
            'title' => 'VOD: Recorded one',
            'video_url' => 'https://stream.example.com/vod/bio_user_1080/x.mp4',
            'status' => 'ready',
            'visibility' => 'public',
        ]);

        // Never went live (pending), scheduled, and private streams must not be listed publicly
        Stream::create(['channel_id' => $channel->id, 'title' => 'Pending', 'visibility' => 'public', 'is_live' => false]);
        Stream::create(['channel_id' => $channel->id, 'title' => 'Private one', 'visibility' => 'private', 'is_live' => false,
            'started_at' => now()->subDays(2), 'ended_at' => now()->subDays(2)->addHour()]);

        $this->get('/channel/bio_user')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Channel/Show')
                ->where('channel.user.bio', 'I play competitive shooters.')
                ->has('pastStreams', 1)
                ->where('pastStreams.0.id', $unrecorded->id)
                ->where('pastStreams.0.description', 'Pushing to Diamond tonight.'));
    }
}
