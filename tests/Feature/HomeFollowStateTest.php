<?php

namespace Tests\Feature;

use App\Models\Channel;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class HomeFollowStateTest extends TestCase
{
    use RefreshDatabase;

    private function creator(string $name, int $followers): Channel
    {
        $user = User::factory()->create(['username' => strtolower($name)]);

        return Channel::create([
            'user_id' => $user->id,
            'name' => $name,
            'slug' => strtolower($name),
            'followers_count' => $followers,
        ]);
    }

    public function test_home_tells_a_logged_in_viewer_which_featured_creators_they_follow(): void
    {
        $viewer = User::factory()->create(['username' => 'viewer']);
        $followed = $this->creator('Alpha', 500);
        $notFollowed = $this->creator('Beta', 300);
        $followed->followers()->attach($viewer->id);

        $response = $this->actingAs($viewer)->get('/');

        $response->assertOk();
        $props = $response->viewData('page')['props'];
        $this->assertContains($followed->id, $props['followedChannelIds']);
        $this->assertNotContains($notFollowed->id, $props['followedChannelIds']);
    }

    public function test_guest_gets_an_empty_followed_list(): void
    {
        $this->creator('Alpha', 500);

        $response = $this->get('/');

        $response->assertOk();
        $this->assertSame([], $response->viewData('page')['props']['followedChannelIds']);
    }
}
