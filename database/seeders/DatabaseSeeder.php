<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Channel;
use App\Models\StreamKey;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

/**
 * Creates ONLY the admin account and the categories.
 *
 * Safe to run more than once: existing rows are never modified (so a changed admin password, an
 * edited category, or the admin's stream key are not reset).
 *
 * Optional .env values for the admin account:
 *   ADMIN_EMAIL=admin@streamverse.tv
 *   ADMIN_PASSWORD=choose-a-strong-password
 */
class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->seedAdmin();
        $this->seedCategories();
    }

    private function seedAdmin(): void
    {
        $email = strtolower((string) env('ADMIN_EMAIL', 'admin@streamverse.tv'));
        $password = (string) env('ADMIN_PASSWORD', 'password123');

        $admin = User::firstOrCreate(
            ['email' => $email],
            [
                'name' => 'Admin',
                'username' => 'admin',
                'password' => Hash::make($password),
                'email_verified_at' => now(),
                'role' => 'super_admin',
            ]
        );

        if ($admin->wasRecentlyCreated && ! env('ADMIN_PASSWORD')) {
            $this->command?->warn('Admin created with the DEFAULT password "password123". Change it right after logging in (or set ADMIN_PASSWORD in .env before seeding).');
        }

        // The admin broadcasts from a normal channel like every other user.
        $channel = Channel::firstOrCreate(
            ['user_id' => $admin->id],
            [
                'name' => 'StreamVerse HQ',
                'slug' => $admin->username,
                'title' => 'Official StreamVerse Channel',
                'description' => 'Official updates from the StreamVerse team.',
                'is_verified' => true,
            ]
        );

        // Only create a key for a brand-new channel (generating one rotates the existing key).
        if ($channel->wasRecentlyCreated) {
            StreamKey::generateForChannel($channel);
        }
    }

    private function seedCategories(): void
    {
        $categories = [
            [
                'name' => 'Gaming',
                'slug' => 'gaming',
                'description' => 'Action, adventures, and top video game broadcasts.',
                'thumbnail_url' => 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=400&auto=format&fit=crop&q=80',
                'is_featured' => true,
            ],
            [
                'name' => 'Esports',
                'slug' => 'esports',
                'description' => 'Professional tournaments, championship leagues, and high-stakes matches.',
                'thumbnail_url' => 'https://images.unsplash.com/photo-1511512578047-dfb367046420?w=400&auto=format&fit=crop&q=80',
                'is_featured' => true,
            ],
            [
                'name' => 'Music',
                'slug' => 'music',
                'description' => 'Electronic synth, guitar loops, chill lofi, and live acoustic sessions.',
                'thumbnail_url' => 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=400&auto=format&fit=crop&q=80',
                'is_featured' => true,
            ],
            [
                'name' => 'Just Chatting',
                'slug' => 'just-chatting',
                'description' => 'Conversations, podcasts, Q&A sessions, and chill hangouts with creators.',
                'thumbnail_url' => 'https://images.unsplash.com/photo-1577563908411-5077b6dc7624?w=400&auto=format&fit=crop&q=80',
                'is_featured' => true,
            ],
            [
                'name' => 'FPS',
                'slug' => 'fps',
                'description' => 'First-person shooters, tactical combat, and twitch-reaction gameplay.',
                'thumbnail_url' => 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=400&auto=format&fit=crop&q=80',
                'is_featured' => false,
            ],
            [
                'name' => 'Minecraft',
                'slug' => 'minecraft',
                'description' => 'Endless sandbox creations, survival SMP, and hardcore world adventures.',
                'thumbnail_url' => 'https://images.unsplash.com/photo-1627856013091-fed6e4e30025?w=400&auto=format&fit=crop&q=80',
                'is_featured' => false,
            ],
        ];

        foreach ($categories as $category) {
            Category::firstOrCreate(
                ['slug' => $category['slug']],
                $category + ['live_channels_count' => 0, 'total_viewers' => 0]
            );
        }
    }
}
