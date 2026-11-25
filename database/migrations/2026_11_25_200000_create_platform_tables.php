<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        // 1. Categories
        Schema::create('categories', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('slug')->unique();
            $table->text('description')->nullable();
            $table->string('thumbnail_url')->nullable();
            $table->boolean('is_featured')->default(false);
            $table->boolean('is_visible')->default(true);
            $table->unsignedInteger('live_channels_count')->default(0);
            $table->unsignedInteger('total_viewers')->default(0);
            $table->timestamps();
        });

        // 2. Channels
        Schema::create('channels', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->string('slug')->unique();
            $table->string('title')->nullable();
            $table->text('description')->nullable();
            $table->string('avatar_url')->nullable();
            $table->string('banner_url')->nullable();
            $table->boolean('is_live')->default(false);
            $table->unsignedBigInteger('current_stream_id')->nullable();
            $table->unsignedInteger('followers_count')->default(0);
            $table->json('social_links')->nullable();
            $table->unsignedInteger('chat_slow_mode')->default(0); // seconds
            $table->boolean('chat_followers_only')->default(false);
            $table->boolean('chat_subscribers_only')->default(false);
            $table->boolean('chat_emotes_only')->default(false);
            $table->timestamps();
        });

        // 3. Stream Keys (Never expose raw stream key, store hash)
        Schema::create('stream_keys', function (Blueprint $table) {
            $table->id();
            $table->foreignId('channel_id')->unique()->constrained()->cascadeOnDelete();
            $table->string('key_hash');
            $table->string('masked_key')->nullable(); // e.g. "live_sk_...9a1f" for display
            $table->boolean('is_active')->default(true);
            $table->timestamp('last_used_at')->nullable();
            $table->timestamps();
        });

        // 4. Streams
        Schema::create('streams', function (Blueprint $table) {
            $table->id();
            $table->foreignId('channel_id')->constrained()->cascadeOnDelete();
            $table->foreignId('category_id')->nullable()->constrained()->nullOnDelete();
            $table->string('title');
            $table->text('description')->nullable();
            $table->string('thumbnail_url')->nullable();
            $table->string('language', 10)->default('en');
            $table->json('tags')->nullable();
            $table->enum('visibility', ['public', 'unlisted', 'private'])->default('public');
            $table->boolean('is_live')->default(false);
            $table->boolean('recording_enabled')->default(false);
            $table->unsignedInteger('current_viewers')->default(0);
            $table->unsignedInteger('peak_viewers')->default(0);
            $table->unsignedInteger('total_views')->default(0);
            $table->timestamp('started_at')->nullable();
            $table->timestamp('ended_at')->nullable();
            $table->timestamps();
        });

        // 5. Recordings (VOD)
        Schema::create('recordings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('stream_id')->constrained()->cascadeOnDelete();
            $table->foreignId('channel_id')->constrained()->cascadeOnDelete();
            $table->string('title');
            $table->text('description')->nullable();
            $table->string('thumbnail_url')->nullable();
            $table->string('video_url');
            $table->string('recorded_path')->nullable(); // /var/lib/mediamtx/recordings/{channel}/{stream_id}
            $table->unsignedInteger('duration_seconds')->default(0);
            $table->unsignedBigInteger('file_size_bytes')->default(0);
            $table->enum('status', ['recording', 'processing', 'ready', 'failed'])->default('recording');
            $table->enum('visibility', ['public', 'private'])->default('public');
            $table->unsignedInteger('views_count')->default(0);
            $table->timestamp('finalized_at')->nullable();
            $table->timestamps();
            $table->softDeletes();
        });

        // 6. Followers
        Schema::create('followers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('channel_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->timestamps();
            $table->unique(['channel_id', 'user_id']);
        });

        // 7. Chat Messages
        Schema::create('chat_messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('stream_id')->constrained()->cascadeOnDelete();
            $table->foreignId('channel_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->text('message');
            $table->string('badge')->default('viewer'); // broadcaster, moderator, subscriber, viewer
            $table->boolean('is_deleted')->default(false);
            $table->foreignId('deleted_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        // 8. Chat Bans & Timeouts
        Schema::create('chat_bans', function (Blueprint $table) {
            $table->id();
            $table->foreignId('channel_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('banned_by_user_id')->constrained('users')->cascadeOnDelete();
            $table->text('reason')->nullable();
            $table->timestamp('expires_at')->nullable(); // null = permanent ban, timestamp = timeout
            $table->timestamps();
            $table->index(['channel_id', 'user_id']);
        });

        // 9. Chat Moderators
        Schema::create('chat_moderators', function (Blueprint $table) {
            $table->id();
            $table->foreignId('channel_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->timestamps();
            $table->unique(['channel_id', 'user_id']);
        });

        // 10. Viewer Sessions (Heartbeat tracking)
        Schema::create('viewer_sessions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('stream_id')->constrained()->cascadeOnDelete();
            $table->string('session_token', 64);
            $table->string('ip_address', 45)->nullable();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamp('last_heartbeat_at')->nullable();
            $table->timestamp('expires_at')->nullable()->index();
            $table->timestamps();
            $table->unique(['stream_id', 'session_token']);
        });

        // 11. Stream Analytics
        Schema::create('stream_analytics', function (Blueprint $table) {
            $table->id();
            $table->foreignId('stream_id')->constrained()->cascadeOnDelete();
            $table->foreignId('channel_id')->constrained()->cascadeOnDelete();
            $table->unsignedInteger('viewers_count')->default(0);
            $table->timestamp('recorded_at')->nullable()->index();
            $table->timestamps();
        });

        // 12. Reports
        Schema::create('reports', function (Blueprint $table) {
            $table->id();
            $table->foreignId('reporter_user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('reported_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('reported_channel_id')->nullable()->constrained('channels')->nullOnDelete();
            $table->foreignId('reported_stream_id')->nullable()->constrained('streams')->nullOnDelete();
            $table->string('reason');
            $table->text('description')->nullable();
            $table->enum('status', ['pending', 'reviewed', 'dismissed', 'action_taken'])->default('pending');
            $table->text('action_notes')->nullable();
            $table->foreignId('reviewed_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        // 13. Platform Settings
        Schema::create('platform_settings', function (Blueprint $table) {
            $table->id();
            $table->string('key')->unique();
            $table->text('value')->nullable();
            $table->string('type', 20)->default('string');
            $table->timestamps();
        });

        // 14. Audit Logs
        Schema::create('audit_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('action');
            $table->string('entity_type')->nullable();
            $table->unsignedBigInteger('entity_id')->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->json('details')->nullable();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('audit_logs');
        Schema::dropIfExists('platform_settings');
        Schema::dropIfExists('reports');
        Schema::dropIfExists('stream_analytics');
        Schema::dropIfExists('viewer_sessions');
        Schema::dropIfExists('chat_moderators');
        Schema::dropIfExists('chat_bans');
        Schema::dropIfExists('chat_messages');
        Schema::dropIfExists('followers');
        Schema::dropIfExists('recordings');
        Schema::dropIfExists('streams');
        Schema::dropIfExists('stream_keys');
        Schema::dropIfExists('channels');
        Schema::dropIfExists('categories');
    }
};
