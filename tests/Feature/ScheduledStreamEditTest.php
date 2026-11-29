<?php

namespace Tests\Feature;

use App\Jobs\GoLiveScheduledStreamJob;
use App\Models\Channel;
use App\Models\Stream;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Queue;
use Tests\TestCase;

class ScheduledStreamEditTest extends TestCase
{
    use RefreshDatabase;

    private function streamer(string $name = 'owner'): array
    {
        $user = User::factory()->create(['role' => 'streamer', 'username' => $name]);
        $channel = Channel::create([
            'user_id' => $user->id,
            'name' => ucfirst($name),
            'slug' => $name,
        ]);

        return [$user, $channel];
    }

    private function scheduled(Channel $channel, array $overrides = []): Stream
    {
        return Stream::create(array_merge([
            'channel_id' => $channel->id,
            'title' => 'Original title',
            'description' => 'Original description',
            'language' => 'en',
            'visibility' => 'public',
            'is_live' => false,
            'is_scheduled' => true,
            'recording_enabled' => true,
            'scheduled_for' => now()->addDays(2),
        ], $overrides));
    }

    private function payload(array $overrides = []): array
    {
        return array_merge([
            'title' => 'Edited title',
            'description' => 'Edited description',
            'category_id' => null,
            'language' => 'es',
            'visibility' => 'unlisted',
            'recording_enabled' => false,
            'thumbnail_url' => null,
            'scheduled_for' => now()->addDays(3)->format('Y-m-d\TH:i'),
        ], $overrides);
    }

    public function test_owner_can_edit_scheduled_stream_and_new_job_is_queued(): void
    {
        Queue::fake();
        [$user, $channel] = $this->streamer();
        $stream = $this->scheduled($channel);

        $response = $this->actingAs($user)->put("/dashboard/streams/{$stream->id}", $this->payload());

        $response->assertSessionHasNoErrors();
        $stream->refresh();
        $this->assertSame('Edited title', $stream->title);
        $this->assertSame('Edited description', $stream->description);
        $this->assertSame('es', $stream->language);
        $this->assertSame('unlisted', $stream->visibility);
        $this->assertFalse($stream->recording_enabled);
        $this->assertTrue($stream->is_scheduled);
        $this->assertSame(now()->addDays(3)->format('Y-m-d'), $stream->scheduled_for->format('Y-m-d'));
        Queue::assertPushed(GoLiveScheduledStreamJob::class);
    }

    public function test_editing_details_without_changing_time_does_not_queue_a_job(): void
    {
        Queue::fake();
        [$user, $channel] = $this->streamer();
        $stream = $this->scheduled($channel);

        $this->actingAs($user)->put("/dashboard/streams/{$stream->id}", $this->payload([
            'scheduled_for' => $stream->scheduled_for->format('Y-m-d\TH:i'),
        ]))->assertSessionHasNoErrors();

        $this->assertSame('Edited title', $stream->fresh()->title);
        Queue::assertNothingPushed();
    }

    public function test_a_changed_time_must_be_in_the_future(): void
    {
        Queue::fake();
        [$user, $channel] = $this->streamer();
        $stream = $this->scheduled($channel);

        $response = $this->actingAs($user)->put("/dashboard/streams/{$stream->id}", $this->payload([
            'scheduled_for' => now()->subHour()->format('Y-m-d\TH:i'),
        ]));

        $response->assertSessionHasErrors('scheduled_for');
        $this->assertSame('Original title', $stream->fresh()->title);
        Queue::assertNothingPushed();
    }

    public function test_title_is_required(): void
    {
        [$user, $channel] = $this->streamer();
        $stream = $this->scheduled($channel);

        $this->actingAs($user)
            ->put("/dashboard/streams/{$stream->id}", $this->payload(['title' => '']))
            ->assertSessionHasErrors('title');
    }

    public function test_cannot_edit_someone_elses_scheduled_stream(): void
    {
        [, $ownerChannel] = $this->streamer('owner');
        [$other] = $this->streamer('other');
        $stream = $this->scheduled($ownerChannel);

        $this->actingAs($other)
            ->put("/dashboard/streams/{$stream->id}", $this->payload())
            ->assertNotFound();

        $this->assertSame('Original title', $stream->fresh()->title);
    }

    public function test_cannot_edit_a_stream_that_is_already_live(): void
    {
        [$user, $channel] = $this->streamer();
        $stream = $this->scheduled($channel, ['is_live' => true, 'is_scheduled' => false, 'started_at' => now()]);

        $this->actingAs($user)
            ->put("/dashboard/streams/{$stream->id}", $this->payload())
            ->assertNotFound();
    }

    public function test_channel_page_exposes_the_live_stream(): void
    {
        [, $channel] = $this->streamer();
        $live = $this->scheduled($channel, [
            'title' => 'On air now',
            'is_live' => true,
            'is_scheduled' => false,
            'started_at' => now(),
            'scheduled_for' => null,
        ]);

        $props = $this->get('/channel/owner')->assertOk()->viewData('page')['props'];

        $this->assertSame($live->id, $props['liveStream']['id']);
        $this->assertSame('On air now', $props['liveStream']['title']);
    }

    public function test_channel_page_has_no_live_stream_when_offline_and_hides_unlisted_from_guests(): void
    {
        [, $channel] = $this->streamer();
        $this->scheduled($channel); // only scheduled
        $props = $this->get('/channel/owner')->assertOk()->viewData('page')['props'];
        $this->assertNull($props['liveStream']);

        $this->scheduled($channel, [
            'is_live' => true,
            'is_scheduled' => false,
            'visibility' => 'unlisted',
            'started_at' => now(),
        ]);
        $props = $this->get('/channel/owner')->viewData('page')['props'];
        $this->assertNull($props['liveStream']);
    }
}
