<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Channel;
use App\Models\ChatMessage;
use App\Models\PlatformSetting;
use App\Models\Recording;
use App\Models\Stream;
use App\Models\StreamKey;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        // 1. Platform Settings
        $settings = [
            ['key' => 'site_name', 'value' => 'StreamPulse', 'type' => 'string'],
            ['key' => 'registration_enabled', 'value' => '1', 'type' => 'boolean'],
            ['key' => 'max_concurrent_streams', 'value' => '100', 'type' => 'integer'],
            ['key' => 'max_recording_duration', 'value' => '480', 'type' => 'integer'], // minutes (8 hours)
            ['key' => 'default_recording_policy', 'value' => '1080p_only', 'type' => 'string'],
            ['key' => 'max_upload_size_mb', 'value' => '25', 'type' => 'integer'],
            ['key' => 'maintenance_mode', 'value' => '0', 'type' => 'boolean'],
        ];
        foreach ($settings as $setting) {
            PlatformSetting::updateOrCreate(['key' => $setting['key']], $setting);
        }

        // 2. Super Admin User
        $admin = User::updateOrCreate(
            ['email' => 'admin@streampulse.tv'],
            [
                'name' => 'Alex Vance (Admin)',
                'username' => 'admin',
                'password' => Hash::make('password123'),
                'email_verified_at' => now(),
                'avatar_url' => 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80',
                'banner_url' => 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=1200&auto=format&fit=crop&q=80',
                'bio' => 'Head Administrator at StreamPulse. Ensuring high uptime, clean chat, and awesome streams!',
                'role' => 'super_admin',
            ]
        );

        $adminChannel = Channel::updateOrCreate(
            ['user_id' => $admin->id],
            [
                'name' => 'StreamPulse HQ',
                'slug' => 'streampulse',
                'title' => 'Official StreamPulse Keynotes & Updates',
                'description' => 'Welcome to the official StreamPulse live channel! Stay tuned for product launches and esports tournaments.',
                'avatar_url' => $admin->avatar_url,
                'banner_url' => $admin->banner_url,
                'is_live' => false,
                'followers_count' => 12500,
                'social_links' => [
                    'twitter' => 'https://twitter.com/streampulse',
                    'discord' => 'https://discord.gg/streampulse',
                    'youtube' => 'https://youtube.com/@streampulse',
                ],
            ]
        );
        StreamKey::generateForChannel($adminChannel);

        // 3. Categories
        $categoriesData = [
            [
                'name' => 'Just Chatting',
                'slug' => 'just-chatting',
                'description' => 'Conversations, podcasts, Q&A sessions, and chill hangouts with creators.',
                'thumbnail_url' => 'https://images.unsplash.com/photo-1577563908411-5077b6dc7624?w=400&auto=format&fit=crop&q=80',
                'is_featured' => true,
                'live_channels_count' => 24,
                'total_viewers' => 18450,
            ],
            [
                'name' => 'Valorant',
                'slug' => 'valorant',
                'description' => 'Tactical 5v5 character-based shooter by Riot Games.',
                'thumbnail_url' => 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=400&auto=format&fit=crop&q=80',
                'is_featured' => true,
                'live_channels_count' => 45,
                'total_viewers' => 34200,
            ],
            [
                'name' => 'Software & Game Dev',
                'slug' => 'software-game-dev',
                'description' => 'Watch programmers build games, full-stack apps, shaders, and web services in real time.',
                'thumbnail_url' => 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=400&auto=format&fit=crop&q=80',
                'is_featured' => true,
                'live_channels_count' => 12,
                'total_viewers' => 8120,
            ],
            [
                'name' => 'League of Legends',
                'slug' => 'league-of-legends',
                'description' => 'Competitive team strategy game in Runeterra.',
                'thumbnail_url' => 'https://images.unsplash.com/photo-1511512578047-dfb367046420?w=400&auto=format&fit=crop&q=80',
                'is_featured' => true,
                'live_channels_count' => 38,
                'total_viewers' => 29500,
            ],
            [
                'name' => 'Apex Legends',
                'slug' => 'apex-legends',
                'description' => 'Fast-paced battle royale game with legendary characters.',
                'thumbnail_url' => 'https://images.unsplash.com/photo-1538481199705-c710c4e965fc?w=400&auto=format&fit=crop&q=80',
                'is_featured' => false,
                'live_channels_count' => 19,
                'total_viewers' => 14300,
            ],
            [
                'name' => 'Music & Live Beats',
                'slug' => 'music-live-beats',
                'description' => 'Electronic synth, guitar loops, chill lofi, and live acoustic sessions.',
                'thumbnail_url' => 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=400&auto=format&fit=crop&q=80',
                'is_featured' => true,
                'live_channels_count' => 15,
                'total_viewers' => 6400,
            ],
        ];

        $categories = [];
        foreach ($categoriesData as $catData) {
            $categories[$catData['slug']] = Category::updateOrCreate(['slug' => $catData['slug']], $catData);
        }

        // 4. Streamers & Active Live Streams
        $streamersData = [
            [
                'name' => 'Kairos',
                'username' => 'kairos',
                'email' => 'kairos@example.com',
                'avatar' => 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=200&auto=format&fit=crop&q=80',
                'banner' => 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=1200&auto=format&fit=crop&q=80',
                'bio' => 'Radiant rank Valorant grinder. Competitive matches every evening + coaching community viewers!',
                'channel_title' => 'ROAD TO IMMORTAL 3 | Solo Queue Grind | !crosshair !settings',
                'category_slug' => 'valorant',
                'is_live' => true,
                'viewers' => 4820,
                'tags' => ['Competitive', 'Ranked', 'English', 'DropsEnabled'],
                'thumbnail' => 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800&auto=format&fit=crop&q=80',
            ],
            [
                'name' => 'Nova_Codes',
                'username' => 'novacodes',
                'email' => 'novacodes@example.com',
                'avatar' => 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=200&auto=format&fit=crop&q=80',
                'banner' => 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=1200&auto=format&fit=crop&q=80',
                'bio' => 'Full-stack software architect building high-throughput distributed systems in Laravel & React.',
                'channel_title' => 'Building a Live Streaming Platform from Scratch with MediaMTX & Laravel ⚡',
                'category_slug' => 'software-game-dev',
                'is_live' => true,
                'viewers' => 2130,
                'tags' => ['Coding', 'PHP', 'React', 'DevOps', 'Architecture'],
                'thumbnail' => 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=800&auto=format&fit=crop&q=80',
            ],
            [
                'name' => 'Aria Beats',
                'username' => 'ariabeats',
                'email' => 'aria@example.com',
                'avatar' => 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200&auto=format&fit=crop&q=80',
                'banner' => 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=1200&auto=format&fit=crop&q=80',
                'bio' => 'Music producer making chill synthwave & lo-fi live with hardware synths.',
                'channel_title' => 'Late Night Synthwave & Chill Lofi Beats ~ Relax / Study With Me 🌙',
                'category_slug' => 'music-live-beats',
                'is_live' => true,
                'viewers' => 1450,
                'tags' => ['Chill', 'Music', 'Synthwave', 'Cozy'],
                'thumbnail' => 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=800&auto=format&fit=crop&q=80',
            ],
            [
                'name' => 'ValkyriePrime',
                'username' => 'valkyrieprime',
                'email' => 'valkyrie@example.com',
                'avatar' => 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=200&auto=format&fit=crop&q=80',
                'banner' => 'https://images.unsplash.com/photo-1511512578047-dfb367046420?w=1200&auto=format&fit=crop&q=80',
                'bio' => 'Challenger mid-laner. Community in-house games every weekend!',
                'channel_title' => 'CLIMBING TO CHALLENGER RANK 1 | Mid Lane Ahri / Syndra Only',
                'category_slug' => 'league-of-legends',
                'is_live' => true,
                'viewers' => 3890,
                'tags' => ['Esports', 'Ranked', 'English'],
                'thumbnail' => 'https://images.unsplash.com/photo-1511512578047-dfb367046420?w=800&auto=format&fit=crop&q=80',
            ],
            [
                'name' => 'ZenithGamer',
                'username' => 'zenith',
                'email' => 'zenith@example.com',
                'avatar' => 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&auto=format&fit=crop&q=80',
                'banner' => 'https://images.unsplash.com/photo-1538481199705-c710c4e965fc?w=1200&auto=format&fit=crop&q=80',
                'bio' => 'Apex Predator rank player. High octane movement, squad wipes, and fun vibes.',
                'channel_title' => 'PRED LOBBIES ONLY | 20 KILLS HUNT | DROPS ACTIVE',
                'category_slug' => 'apex-legends',
                'is_live' => false,
                'viewers' => 0,
                'tags' => ['FPS', 'HighSkill', 'BattleRoyale'],
                'thumbnail' => 'https://images.unsplash.com/photo-1538481199705-c710c4e965fc?w=800&auto=format&fit=crop&q=80',
            ],
        ];

        foreach ($streamersData as $sData) {
            $user = User::updateOrCreate(
                ['email' => $sData['email']],
                [
                    'name' => $sData['name'],
                    'username' => $sData['username'],
                    'password' => Hash::make('password123'),
                    'email_verified_at' => now(),
                    'avatar_url' => $sData['avatar'],
                    'banner_url' => $sData['banner'],
                    'bio' => $sData['bio'],
                    'role' => 'streamer',
                ]
            );

            $channel = Channel::updateOrCreate(
                ['user_id' => $user->id],
                [
                    'name' => $sData['name'],
                    'slug' => $sData['username'],
                    'title' => $sData['channel_title'],
                    'description' => $sData['bio'],
                    'avatar_url' => $sData['avatar'],
                    'banner_url' => $sData['banner'],
                    'is_live' => $sData['is_live'],
                    'followers_count' => rand(1500, 32000),
                    'social_links' => [
                        'twitter' => "https://twitter.com/{$sData['username']}",
                        'discord' => "https://discord.gg/{$sData['username']}",
                    ],
                ]
            );

            StreamKey::generateForChannel($channel);

            $category = $categories[$sData['category_slug']] ?? null;

            // Create active stream if live
            if ($sData['is_live']) {
                $stream = Stream::create([
                    'channel_id' => $channel->id,
                    'category_id' => $category?->id,
                    'title' => $sData['channel_title'],
                    'description' => $sData['bio'],
                    'thumbnail_url' => $sData['thumbnail'],
                    'language' => 'en',
                    'tags' => $sData['tags'],
                    'visibility' => 'public',
                    'is_live' => true,
                    'recording_enabled' => true,
                    'current_viewers' => $sData['viewers'],
                    'peak_viewers' => (int) ($sData['viewers'] * 1.3),
                    'total_views' => (int) ($sData['viewers'] * 2.8),
                    'started_at' => now()->subMinutes(rand(30, 240)),
                ]);

                $channel->update(['current_stream_id' => $stream->id]);

                // Seed some chat messages
                $chatComments = [
                    'POG gameplay right here!!',
                    'Welcome everyone, enjoy the stream!',
                    'what is your resolution settings?',
                    'Can we get a raid after this match?!',
                    'Loving the lavender theme on this site!',
                    'That flick shot was insane!',
                    'Lofi vibes are on point tonight ✨',
                    'Are you streaming again tomorrow?',
                ];

                foreach ($chatComments as $comment) {
                    ChatMessage::create([
                        'stream_id' => $stream->id,
                        'channel_id' => $channel->id,
                        'user_id' => $admin->id,
                        'message' => $comment,
                        'badge' => 'viewer',
                        'created_at' => now()->subSeconds(rand(5, 300)),
                    ]);
                }
            }

            // Create past broadcast (VOD)
            Recording::create([
                'stream_id' => $channel->current_stream_id ?? 1,
                'channel_id' => $channel->id,
                'title' => 'Past Broadcast: ' . $sData['channel_title'],
                'description' => 'Full past broadcast recording in crisp 1080p 60fps.',
                'thumbnail_url' => $sData['thumbnail'],
                'video_url' => "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
                'recorded_path' => "/var/lib/mediamtx/recordings/{$channel->slug}/1",
                'duration_seconds' => rand(3600, 14400),
                'file_size_bytes' => rand(1500000000, 5000000000),
                'status' => 'ready',
                'visibility' => 'public',
                'views_count' => rand(200, 5400),
                'finalized_at' => now()->subDays(rand(1, 7)),
            ]);
        }
    }
}
