<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Custom emotes a streamer uploads for their own chat
        Schema::create('channel_emotes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('channel_id')->constrained()->cascadeOnDelete();
            // What viewers type, e.g. "gautamHype" (case-sensitive, unique per channel)
            $table->string('code', 32);
            $table->string('image_path');
            $table->timestamps();
            $table->unique(['channel_id', 'code']);
        });

        // Chat replies + fast "top chatters this stream"
        Schema::table('chat_messages', function (Blueprint $table) {
            $table->foreignId('reply_to_id')->nullable()->after('user_id')->constrained('chat_messages')->nullOnDelete();
            $table->index(['stream_id', 'user_id']);
        });

        // Follower goal bar for the OBS overlay
        Schema::table('channels', function (Blueprint $table) {
            $table->string('follower_goal_title', 80)->nullable();
            $table->unsignedInteger('follower_goal_target')->nullable();
        });

        // Notification centre (Laravel database notifications)
        if (! Schema::hasTable('notifications')) {
            Schema::create('notifications', function (Blueprint $table) {
                $table->uuid('id')->primary();
                $table->string('type');
                $table->morphs('notifiable');
                $table->text('data');
                $table->timestamp('read_at')->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('notifications');
        Schema::table('channels', fn (Blueprint $table) => $table->dropColumn(['follower_goal_title', 'follower_goal_target']));
        Schema::table('chat_messages', function (Blueprint $table) {
            $table->dropIndex(['stream_id', 'user_id']);
            $table->dropConstrainedForeignId('reply_to_id');
        });
        Schema::dropIfExists('channel_emotes');
    }
};
