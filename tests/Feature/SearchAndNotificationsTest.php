<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Channel;
use App\Models\Stream;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SearchAndNotificationsTest extends TestCase
{
    use RefreshDatabase;

    public function test_search_suggestions_returns_live_matches(): void
    {
        $user = User::factory()->create();
        $channel = Channel::create([
            'user_id' => $user->id,
            'name' => 'ShadowGamer',
            'slug' => 'shadowgamer',
            'is_live' => true,
            'followers_count' => 500,
        ]);

        $category = Category::create([
            'name' => 'Gaming',
            'slug' => 'gaming',
            'is_visible' => true,
        ]);

        Stream::create([
            'channel_id' => $channel->id,
            'category_id' => $category->id,
            'title' => 'Epic Rank Push',
            'visibility' => 'public',
            'is_live' => true,
            'current_viewers' => 120,
        ]);

        $response = $this->getJson('/api/search/suggestions?q=Epic');
        $response->assertStatus(200)
            ->assertJsonStructure([
                'query',
                'streams',
                'channels',
                'categories',
            ]);

        $this->assertCount(1, $response->json('streams'));
    }

    public function test_notifications_endpoint_returns_alerts(): void
    {
        $response = $this->getJson('/api/notifications');
        $response->assertStatus(200)
            ->assertJsonStructure([
                'unread_count',
                'notifications',
            ]);
    }

    public function test_following_page_accessible(): void
    {
        $response = $this->get('/following');
        $response->assertStatus(200);
    }
}
