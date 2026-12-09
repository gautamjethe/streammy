<?php

namespace Tests\Feature;

use App\Models\Channel;
use App\Models\ChatBan;
use App\Models\ChatMessage;
use App\Models\Stream;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ChannelModeratorsTest extends TestCase
{
    use RefreshDatabase;

    private User $owner;
    private Channel $channel;
    private Stream $stream;

    protected function setUp(): void
    {
        parent::setUp();
        $this->owner = User::factory()->create(['role' => 'streamer', 'username' => 'boss']);
        $this->channel = Channel::create(['user_id' => $this->owner->id, 'name' => 'Boss', 'slug' => 'boss']);
        $this->stream = Stream::create(['channel_id' => $this->channel->id, 'title' => 'Live', 'is_live' => true, 'started_at' => now()]);
    }

    private function message(User $user): ChatMessage
    {
        return ChatMessage::create(['stream_id' => $this->stream->id, 'channel_id' => $this->channel->id, 'user_id' => $user->id, 'message' => 'hi']);
    }

    public function test_owner_adds_and_removes_a_moderator_by_username(): void
    {
        $helper = User::factory()->create(['username' => 'helper']);

        $this->actingAs($this->owner)->postJson("/api/channels/{$this->channel->id}/moderators", ['username' => '@Helper'])
            ->assertOk();
        $this->assertTrue($this->channel->isModeratedBy($helper));

        $this->actingAs($this->owner)->deleteJson("/api/channels/{$this->channel->id}/moderators/{$helper->id}")->assertOk();
        $this->assertFalse($this->channel->fresh()->isModeratedBy($helper));
    }

    public function test_only_the_owner_can_manage_moderators(): void
    {
        $mod = User::factory()->create();
        $this->channel->moderators()->attach($mod->id);
        $other = User::factory()->create();

        $this->actingAs($mod)->postJson("/api/channels/{$this->channel->id}/moderators", ['user_id' => $other->id])->assertForbidden();
        $this->actingAs($other)->postJson("/api/channels/{$this->channel->id}/moderators", ['user_id' => $other->id])->assertForbidden();
    }

    public function test_adding_a_banned_viewer_as_moderator_lifts_their_chat_ban(): void
    {
        $viewer = User::factory()->create();
        ChatBan::create(['channel_id' => $this->channel->id, 'user_id' => $viewer->id, 'banned_by_user_id' => $this->owner->id]);

        $this->actingAs($this->owner)->postJson("/api/channels/{$this->channel->id}/moderators", ['user_id' => $viewer->id])->assertOk();

        $this->assertSame(0, ChatBan::count());
    }

    public function test_moderator_can_delete_and_ban_regular_viewers(): void
    {
        $mod = User::factory()->create();
        $this->channel->moderators()->attach($mod->id);
        $viewer = User::factory()->create();

        $this->actingAs($mod)->deleteJson('/api/messages/'.$this->message($viewer)->id)->assertOk();
        $this->actingAs($mod)->postJson("/api/channels/{$this->channel->id}/moderate", [
            'user_id' => $viewer->id, 'action' => 'timeout', 'duration_minutes' => 5,
        ])->assertOk();

        $this->assertDatabaseHas('chat_bans', ['user_id' => $viewer->id]);
    }

    public function test_moderator_cannot_act_on_the_broadcaster_or_other_moderators(): void
    {
        $mod = User::factory()->create();
        $otherMod = User::factory()->create();
        $this->channel->moderators()->attach([$mod->id, $otherMod->id]);

        $this->actingAs($mod)->postJson("/api/channels/{$this->channel->id}/moderate", ['user_id' => $this->owner->id, 'action' => 'ban'])
            ->assertForbidden();
        $this->actingAs($mod)->postJson("/api/channels/{$this->channel->id}/moderate", ['user_id' => $otherMod->id, 'action' => 'ban'])
            ->assertForbidden();
        $this->actingAs($mod)->deleteJson('/api/messages/'.$this->message($this->owner)->id)->assertForbidden();

        // The owner can still remove a moderator's messages
        $this->actingAs($this->owner)->deleteJson('/api/messages/'.$this->message($mod)->id)->assertOk();
        $this->assertSame(0, ChatBan::count());
    }

    public function test_moderators_get_the_moderator_badge_and_skip_slow_mode(): void
    {
        $this->channel->update(['chat_slow_mode' => 60]);
        $mod = User::factory()->create();
        $this->channel->moderators()->attach($mod->id);

        $this->actingAs($mod)->postJson("/api/streams/{$this->stream->id}/messages", ['message' => 'one'])
            ->assertCreated()->assertJson(['badge' => 'moderator']);
        $this->actingAs($mod)->postJson("/api/streams/{$this->stream->id}/messages", ['message' => 'two'])->assertCreated();
    }

    public function test_dashboard_lists_moderators(): void
    {
        $mod = User::factory()->create(['username' => 'listed']);
        $this->channel->moderators()->attach($mod->id);
        $this->owner->forceFill(['email_verified_at' => now()])->save();

        $props = $this->actingAs($this->owner)->get('/dashboard/chat')->assertOk()->viewData('page')['props'];

        $this->assertSame('listed', $props['moderators'][0]['username']);
    }
}
