<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Channel points: viewers earn points for watching and spend them on rewards and predictions.
     */
    public function up(): void
    {
        Schema::table('channels', function (Blueprint $table) {
            $table->boolean('points_enabled')->default(true)->after('chat_emotes_only');
            $table->string('points_name', 30)->default('Points')->after('points_enabled');
            // Points a logged-in viewer earns for every 5 minutes watched live
            $table->unsignedInteger('points_per_interval')->default(10)->after('points_name');
            // Secret part of the OBS browser-source URL that shows polls and predictions on stream
            $table->string('overlay_token', 40)->nullable()->unique()->after('points_per_interval');
        });

        Schema::create('channel_point_balances', function (Blueprint $table) {
            $table->id();
            $table->foreignId('channel_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->unsignedBigInteger('balance')->default(0);
            $table->unsignedBigInteger('lifetime_earned')->default(0);
            $table->timestamp('last_watch_award_at')->nullable();
            $table->timestamps();
            $table->unique(['channel_id', 'user_id']);
        });

        // Ledger of every change, so balances can always be explained
        Schema::create('channel_point_transactions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('channel_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->bigInteger('amount');
            $table->string('type', 30); // watch, redemption, redemption_refund, prediction_bet, prediction_payout, prediction_refund
            $table->string('description')->nullable();
            $table->nullableMorphs('reference');
            $table->timestamp('created_at')->useCurrent();
            $table->index(['channel_id', 'user_id', 'created_at']);
        });

        Schema::create('channel_rewards', function (Blueprint $table) {
            $table->id();
            $table->foreignId('channel_id')->constrained()->cascadeOnDelete();
            $table->string('title', 60);
            $table->string('description', 200)->nullable();
            $table->unsignedInteger('cost');
            // highlight_message = built-in "highlight my chat message"; custom = streamer fulfils it (e.g. pick a song)
            $table->string('type', 20)->default('custom');
            $table->boolean('requires_input')->default(false);
            $table->string('input_prompt', 100)->nullable();
            $table->unsignedInteger('cooldown_seconds')->default(0);
            $table->boolean('is_enabled')->default(true);
            $table->string('color', 7)->default('#7C3AED');
            $table->timestamps();
        });

        Schema::create('reward_redemptions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('reward_id')->nullable()->constrained('channel_rewards')->nullOnDelete();
            $table->foreignId('channel_id')->constrained()->cascadeOnDelete();
            $table->foreignId('stream_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('reward_title', 60);
            $table->unsignedInteger('cost');
            $table->string('user_input', 500)->nullable();
            $table->string('status', 20)->default('pending'); // pending, fulfilled, rejected (refunded)
            $table->timestamp('resolved_at')->nullable();
            $table->timestamps();
            $table->index(['channel_id', 'status']);
        });

        Schema::table('chat_messages', function (Blueprint $table) {
            $table->boolean('is_highlighted')->default(false)->after('badge');
        });
    }

    public function down(): void
    {
        Schema::table('chat_messages', fn (Blueprint $table) => $table->dropColumn('is_highlighted'));
        Schema::dropIfExists('reward_redemptions');
        Schema::dropIfExists('channel_rewards');
        Schema::dropIfExists('channel_point_transactions');
        Schema::dropIfExists('channel_point_balances');
        Schema::table('channels', function (Blueprint $table) {
            $table->dropUnique(['overlay_token']);
            $table->dropColumn(['points_enabled', 'points_name', 'points_per_interval', 'overlay_token']);
        });
    }
};
