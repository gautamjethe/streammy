<?php

namespace Tests\Feature;

use App\Models\Channel;
use App\Models\ChannelReward;
use App\Models\ChatMessage;
use App\Models\Poll;
use App\Models\Prediction;
use App\Models\RewardRedemption;
use App\Models\Stream;
use App\Models\User;
use App\Services\ChannelPoints;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class ChannelPointsAndPredictionsTest extends TestCase
{
    use RefreshDatabase;

    private User $owner;
    private Channel $channel;
    private Stream $stream;

    protected function setUp(): void
    {
        parent::setUp();
        Notification::fake();
        $this->owner = User::factory()->create(['role' => 'streamer']);
        $this->channel = Channel::create(['user_id' => $this->owner->id, 'name' => 'Arena', 'slug' => 'arena', 'is_live' => true]);
        $this->stream = Stream::create(['channel_id' => $this->channel->id, 'title' => 'Finals', 'is_live' => true, 'started_at' => now()]);
    }

    private function viewerWith(int $points): User
    {
        $user = User::factory()->create();
        if ($points > 0) {
            ChannelPoints::credit($this->channel->id, $user->id, $points, 'test', 'seed');
        }

        return $user;
    }

    private function balance(User $user): int
    {
        return ChannelPoints::balance($this->channel, $user);
    }

    /* --------------------------------------------------------------- Points */

    public function test_viewers_earn_points_for_every_five_minutes_watched(): void
    {
        $viewer = User::factory()->create();
        $heartbeat = fn () => $this->actingAs($viewer)->postJson("/api/streams/{$this->stream->id}/heartbeat", ['session_token' => 'tab-1']);

        $heartbeat(); // starts the timer
        $this->travel(2)->minutes();
        $heartbeat();
        $this->assertSame(0, $this->balance($viewer));

        $this->travel(3)->minutes();
        $heartbeat()->assertJson(['points_awarded' => 10]);
        $this->assertSame(10, $this->balance($viewer));

        // A second tab does not earn twice
        $this->actingAs($viewer)->postJson("/api/streams/{$this->stream->id}/heartbeat", ['session_token' => 'tab-2']);
        $this->assertSame(10, $this->balance($viewer));
    }

    public function test_coming_back_after_a_long_break_starts_a_new_interval(): void
    {
        $viewer = User::factory()->create();
        $this->actingAs($viewer)->postJson("/api/streams/{$this->stream->id}/heartbeat", ['session_token' => 't']);

        $this->travel(30)->minutes();
        $this->actingAs($viewer)->postJson("/api/streams/{$this->stream->id}/heartbeat", ['session_token' => 't']);

        $this->assertSame(0, $this->balance($viewer), 'time away is not paid');
    }

    public function test_the_broadcaster_and_guests_earn_nothing(): void
    {
        $this->actingAs($this->owner)->postJson("/api/streams/{$this->stream->id}/heartbeat", ['session_token' => 'o']);
        $this->travel(6)->minutes();
        $this->actingAs($this->owner)->postJson("/api/streams/{$this->stream->id}/heartbeat", ['session_token' => 'o'])
            ->assertJson(['points_awarded' => 0]);
    }

    public function test_highlight_reward_posts_a_highlighted_message_and_costs_points(): void
    {
        $reward = $this->channel->rewards()->create(['title' => 'Highlight', 'cost' => 100, 'type' => ChannelReward::TYPE_HIGHLIGHT, 'requires_input' => true]);
        $viewer = $this->viewerWith(150);

        $this->actingAs($viewer)->postJson("/api/rewards/{$reward->id}/redeem", ['stream_id' => $this->stream->id, 'input' => 'GG!'])
            ->assertCreated()->assertJson(['balance' => 50]);

        $this->assertDatabaseHas('chat_messages', ['user_id' => $viewer->id, 'message' => 'GG!', 'is_highlighted' => true]);

        $this->actingAs($viewer)->postJson("/api/rewards/{$reward->id}/redeem", ['stream_id' => $this->stream->id, 'input' => 'again'])
            ->assertStatus(422)->assertJsonValidationErrors('points');
        $this->assertSame(50, $this->balance($viewer));
    }

    public function test_banned_viewer_cannot_buy_a_highlight(): void
    {
        $reward = $this->channel->rewards()->create(['title' => 'Highlight', 'cost' => 10, 'type' => ChannelReward::TYPE_HIGHLIGHT, 'requires_input' => true]);
        $viewer = $this->viewerWith(100);
        \App\Models\ChatBan::create(['channel_id' => $this->channel->id, 'user_id' => $viewer->id, 'banned_by_user_id' => $this->owner->id]);

        $this->actingAs($viewer)->postJson("/api/rewards/{$reward->id}/redeem", ['stream_id' => $this->stream->id, 'input' => 'hi'])
            ->assertStatus(422);
        $this->assertSame(100, $this->balance($viewer));
        $this->assertSame(0, ChatMessage::count());
    }

    public function test_custom_reward_waits_in_the_queue_and_rejecting_refunds(): void
    {
        $reward = $this->channel->rewards()->create(['title' => 'Pick a song', 'cost' => 300, 'requires_input' => true, 'cooldown_seconds' => 60]);
        $viewer = $this->viewerWith(1000);

        $this->actingAs($viewer)->postJson("/api/rewards/{$reward->id}/redeem", ['stream_id' => $this->stream->id, 'input' => 'Song 2'])
            ->assertCreated();
        $redemption = RewardRedemption::firstOrFail();
        $this->assertSame('pending', $redemption->status);
        $this->assertSame(700, $this->balance($viewer));

        // Cooldown applies to the whole channel
        $this->actingAs($this->viewerWith(1000))->postJson("/api/rewards/{$reward->id}/redeem", ['stream_id' => $this->stream->id, 'input' => 'x'])
            ->assertStatus(422);

        $this->actingAs($this->owner)->post("/dashboard/channel-points/redemptions/{$redemption->id}/reject");
        $this->assertSame('rejected', $redemption->fresh()->status);
        $this->assertSame(1000, $this->balance($viewer));

        // Rejecting twice must not refund twice
        $this->actingAs($this->owner)->post("/dashboard/channel-points/redemptions/{$redemption->id}/reject");
        $this->assertSame(1000, $this->balance($viewer));
    }

    public function test_rewards_cannot_be_redeemed_while_offline(): void
    {
        $reward = $this->channel->rewards()->create(['title' => 'Hydrate', 'cost' => 10]);
        $this->stream->update(['is_live' => false, 'ended_at' => now()]);

        $this->actingAs($this->viewerWith(100))->postJson("/api/rewards/{$reward->id}/redeem", ['stream_id' => $this->stream->id])
            ->assertStatus(422);
    }

    /* ---------------------------------------------------------------- Polls */

    public function test_poll_lifecycle(): void
    {
        $viewer = User::factory()->create();

        $this->actingAs($viewer)->postJson("/api/streams/{$this->stream->id}/polls", [
            'question' => 'Next map?', 'options' => ['Dust', 'Mirage'], 'duration_seconds' => 60,
        ])->assertForbidden();

        $poll = $this->actingAs($this->owner)->postJson("/api/streams/{$this->stream->id}/polls", [
            'question' => 'Next map?', 'options' => ['Dust', 'Mirage'], 'duration_seconds' => 60,
        ])->assertCreated()->json('poll');

        $dust = $poll['options'][0]['id'];
        $this->actingAs($viewer)->postJson("/api/polls/{$poll['id']}/vote", ['option_id' => $dust])
            ->assertOk()->assertJsonPath('poll.total_votes', 1);
        $this->actingAs($viewer)->postJson("/api/polls/{$poll['id']}/vote", ['option_id' => $dust])->assertStatus(422);

        // Only one poll at a time
        $this->actingAs($this->owner)->postJson("/api/streams/{$this->stream->id}/polls", [
            'question' => 'Another?', 'options' => ['a', 'b'], 'duration_seconds' => 60,
        ])->assertStatus(422);

        $this->travel(61)->seconds();
        $this->actingAs(User::factory()->create())->postJson("/api/polls/{$poll['id']}/vote", ['option_id' => $dust])->assertStatus(422);
        $this->assertSame('ended', Poll::find($poll['id'])->status);
    }

    public function test_channel_moderators_can_run_polls(): void
    {
        $mod = User::factory()->create();
        $this->channel->moderators()->attach($mod->id);

        $this->actingAs($mod)->postJson("/api/streams/{$this->stream->id}/polls", [
            'question' => 'Mods choose', 'options' => ['yes', 'no'], 'duration_seconds' => 30,
        ])->assertCreated();
    }

    public function test_interaction_state_shows_the_poll_and_the_viewers_vote(): void
    {
        $viewer = $this->viewerWith(40);
        $poll = $this->actingAs($this->owner)->postJson("/api/streams/{$this->stream->id}/polls", [
            'question' => 'Q', 'options' => ['a', 'b'], 'duration_seconds' => 60,
        ])->json('poll');
        $this->actingAs($viewer)->postJson("/api/polls/{$poll['id']}/vote", ['option_id' => $poll['options'][1]['id']]);

        $this->actingAs($viewer)->getJson("/api/streams/{$this->stream->id}/interactions")
            ->assertOk()
            ->assertJsonPath('poll.id', $poll['id'])
            ->assertJsonPath('my_vote', $poll['options'][1]['id'])
            ->assertJsonPath('points.balance', 40)
            ->assertJsonPath('can_manage', false);
    }

    /* ---------------------------------------------------------- Predictions */

    private function startPrediction(): array
    {
        return $this->actingAs($this->owner)->postJson("/api/streams/{$this->stream->id}/predictions", [
            'title' => 'Do we win?', 'outcomes' => ['Yes', 'No'], 'window_seconds' => 120,
        ])->assertCreated()->json('prediction');
    }

    public function test_winners_share_the_losing_pool_in_proportion(): void
    {
        $prediction = $this->startPrediction();
        [$yes, $no] = array_column($prediction['outcomes'], 'id');

        $alice = $this->viewerWith(1000);
        $bob = $this->viewerWith(1000);
        $carol = $this->viewerWith(1000);

        $this->actingAs($alice)->postJson("/api/predictions/{$prediction['id']}/bet", ['outcome_id' => $yes, 'points' => 100])->assertOk();
        $this->actingAs($bob)->postJson("/api/predictions/{$prediction['id']}/bet", ['outcome_id' => $yes, 'points' => 300])->assertOk();
        $this->actingAs($carol)->postJson("/api/predictions/{$prediction['id']}/bet", ['outcome_id' => $no, 'points' => 200])->assertOk();

        $this->actingAs($this->owner)->postJson("/api/predictions/{$prediction['id']}/resolve", ['outcome_id' => $yes])
            ->assertOk()->assertJsonPath('prediction.status', 'resolved');

        // Alice: 100 back + 100/400 of 200 = 150. Bob: 300 + 300/400 of 200 = 450.
        $this->assertSame(1050, $this->balance($alice));
        $this->assertSame(1150, $this->balance($bob));
        $this->assertSame(800, $this->balance($carol));

        // Paying out twice is impossible
        $this->actingAs($this->owner)->postJson("/api/predictions/{$prediction['id']}/resolve", ['outcome_id' => $yes])->assertStatus(422);
        $this->assertSame(1050, $this->balance($alice));
    }

    public function test_cancelling_refunds_everyone(): void
    {
        $prediction = $this->startPrediction();
        $viewer = $this->viewerWith(500);
        $this->actingAs($viewer)->postJson("/api/predictions/{$prediction['id']}/bet", ['outcome_id' => $prediction['outcomes'][1]['id'], 'points' => 500]);
        $this->assertSame(0, $this->balance($viewer));

        $this->actingAs($this->owner)->postJson("/api/predictions/{$prediction['id']}/cancel")->assertOk();

        $this->assertSame(500, $this->balance($viewer));
    }

    public function test_bets_are_checked(): void
    {
        $prediction = $this->startPrediction();
        [$yes, $no] = array_column($prediction['outcomes'], 'id');
        $viewer = $this->viewerWith(100);

        $this->actingAs($viewer)->postJson("/api/predictions/{$prediction['id']}/bet", ['outcome_id' => $yes, 'points' => 101])
            ->assertStatus(422)->assertJsonValidationErrors('points');

        $this->actingAs($viewer)->postJson("/api/predictions/{$prediction['id']}/bet", ['outcome_id' => $yes, 'points' => 40])->assertOk();
        $this->actingAs($viewer)->postJson("/api/predictions/{$prediction['id']}/bet", ['outcome_id' => $no, 'points' => 10])
            ->assertStatus(422)->assertJsonValidationErrors('outcome_id');
        $this->actingAs($viewer)->postJson("/api/predictions/{$prediction['id']}/bet", ['outcome_id' => $yes, 'points' => 10])
            ->assertOk()->assertJsonPath('my_entry.points', 50);

        $this->actingAs($this->owner)->postJson("/api/predictions/{$prediction['id']}/bet", ['outcome_id' => $yes, 'points' => 1])
            ->assertStatus(422);

        // Window over: bets close, but the result can still be picked
        $this->travel(121)->seconds();
        $this->actingAs($viewer)->postJson("/api/predictions/{$prediction['id']}/bet", ['outcome_id' => $yes, 'points' => 1])->assertStatus(422);
        $this->assertSame('locked', Prediction::find($prediction['id'])->status);
        $this->actingAs($this->owner)->postJson("/api/predictions/{$prediction['id']}/resolve", ['outcome_id' => $yes])->assertOk();
        $this->assertSame(100, $this->balance($viewer), 'sole winner gets their points back');
    }

    public function test_ending_the_stream_stops_bets(): void
    {
        $prediction = $this->startPrediction();
        $this->stream->update(['is_live' => false, 'ended_at' => now()]);

        $this->assertSame('locked', Prediction::find($prediction['id'])->status);
    }

    public function test_overlay_shows_the_live_poll_with_the_secret_url_only(): void
    {
        $this->actingAs($this->owner)->postJson("/api/streams/{$this->stream->id}/polls", [
            'question' => 'On stream?', 'options' => ['a', 'b'], 'duration_seconds' => 60,
        ]);
        $token = $this->channel->ensureOverlayToken();

        $this->getJson("/overlay/{$token}/state")->assertOk()->assertJsonPath('poll.question', 'On stream?');
        $this->getJson('/overlay/wrong-token/state')->assertNotFound();
        $this->assertArrayNotHasKey('overlay_token', $this->channel->fresh()->toArray());
    }

    public function test_dashboard_creates_the_highlight_reward_for_new_channels(): void
    {
        $props = $this->actingAs($this->owner)->get('/dashboard/channel-points')->assertOk()->viewData('page')['props'];

        $this->assertSame(ChannelReward::TYPE_HIGHLIGHT, $props['rewards'][0]['type']);

        // The overlay links moved to the Overlays page
        $urls = $this->actingAs($this->owner)->get('/dashboard/overlays')->assertOk()->viewData('page')['props']['urls'];
        $this->assertStringContainsString('/overlay/', $urls['alerts']);
        $this->assertStringEndsWith('/goal', $urls['goal']);
        $this->assertStringEndsWith('/chat', $urls['chat']);
    }
}
