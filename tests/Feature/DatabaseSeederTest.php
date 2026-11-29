<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Channel;
use App\Models\ChatMessage;
use App\Models\Recording;
use App\Models\Stream;
use App\Models\StreamKey;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class DatabaseSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_seeder_creates_only_the_admin_account_and_categories(): void
    {
        $this->seed(DatabaseSeeder::class);

        $this->assertEquals(1, User::count());
        $admin = User::first();
        $this->assertEquals('super_admin', $admin->role);
        $this->assertNotNull($admin->email_verified_at);
        $this->assertEquals('admin@streamverse.tv', $admin->email);

        // The admin's own channel + stream key (needed to log in and use the dashboard)
        $this->assertEquals(1, Channel::count());
        $this->assertEquals(1, StreamKey::count());

        $this->assertEquals(6, Category::count());
        $this->assertEquals(0, Category::sum('total_viewers'));

        // No demo content
        $this->assertEquals(0, Stream::count());
        $this->assertEquals(0, Recording::count());
        $this->assertEquals(0, ChatMessage::count());
    }

    public function test_running_the_seeder_again_changes_nothing(): void
    {
        $this->seed(DatabaseSeeder::class);

        $admin = User::first();
        $admin->update(['password' => Hash::make('my-new-secret')]);
        $keyHash = StreamKey::first()->key_hash;
        Category::where('slug', 'gaming')->update(['description' => 'Edited by admin']);

        $this->seed(DatabaseSeeder::class);

        $this->assertEquals(1, User::count());
        $this->assertTrue(Hash::check('my-new-secret', $admin->fresh()->password));
        $this->assertEquals($keyHash, StreamKey::first()->key_hash);
        $this->assertEquals(6, Category::count());
        $this->assertEquals('Edited by admin', Category::where('slug', 'gaming')->value('description'));
    }
}
