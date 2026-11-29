<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminPanelTest extends TestCase
{
    use RefreshDatabase;

    public function test_regular_viewer_cannot_access_admin_panel(): void
    {
        $user = User::factory()->create(['role' => 'viewer']);

        $response = $this->actingAs($user)->get('/admin');
        $response->assertStatus(403);
    }

    public function test_admin_can_access_admin_dashboard(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);

        $response = $this->actingAs($admin)->get('/admin');
        $response->assertStatus(200);
    }

    public function test_admin_can_update_user_role(): void
    {
        $admin = User::factory()->create(['role' => 'super_admin']);
        $targetUser = User::factory()->create(['role' => 'viewer']);

        $response = $this->actingAs($admin)->put("/admin/users/{$targetUser->id}", [
            'role' => 'moderator',
            'is_suspended' => false,
            'is_banned' => false,
        ]);

        $response->assertRedirect();
        $this->assertDatabaseHas('users', [
            'id' => $targetUser->id,
            'role' => 'moderator',
        ]);
    }

    public function test_admin_can_access_infrastructure_and_metrics(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);

        $response = $this->actingAs($admin)->get('/admin/infrastructure');
        $response->assertStatus(200);

        $metricsResponse = $this->actingAs($admin)->getJson('/admin/infrastructure/metrics');
        $metricsResponse->assertStatus(200);
        $metricsResponse->assertJsonStructure([
            'success',
            'metrics' => [
                'active_publishers',
                'total_readers',
                'ingest_bitrate_mbps',
            ],
            'paths',
            'rtmpSessions',
            'hlsMuxers',
        ]);
    }

    public function test_admin_can_kick_stream_path(): void
    {
        \Illuminate\Support\Facades\Http::fake([
            '*/v3/paths/delete/*' => \Illuminate\Support\Facades\Http::response([], 200),
        ]);

        $admin = User::factory()->create(['role' => 'admin']);

        $response = $this->actingAs($admin)->postJson('/admin/infrastructure/kick', [
            'path' => 'demo_stream_1080',
        ]);

        $response->assertStatus(200);
        $response->assertJson([
            'success' => true,
        ]);
    }
}
