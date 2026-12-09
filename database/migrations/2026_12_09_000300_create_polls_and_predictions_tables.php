<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('polls', function (Blueprint $table) {
            $table->id();
            $table->foreignId('stream_id')->constrained()->cascadeOnDelete();
            $table->foreignId('channel_id')->constrained()->cascadeOnDelete();
            $table->foreignId('created_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('question', 120);
            $table->string('status', 20)->default('active'); // active, ended
            $table->unsignedInteger('duration_seconds');
            $table->timestamp('ends_at');
            $table->timestamp('ended_at')->nullable();
            $table->timestamps();
            $table->index(['stream_id', 'status']);
        });

        Schema::create('poll_options', function (Blueprint $table) {
            $table->id();
            $table->foreignId('poll_id')->constrained()->cascadeOnDelete();
            $table->string('label', 60);
            $table->unsignedInteger('votes_count')->default(0);
            $table->unsignedTinyInteger('position')->default(0);
        });

        Schema::create('poll_votes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('poll_id')->constrained()->cascadeOnDelete();
            $table->foreignId('poll_option_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->timestamp('created_at')->useCurrent();
            $table->unique(['poll_id', 'user_id']); // one vote per viewer
        });

        Schema::create('predictions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('stream_id')->constrained()->cascadeOnDelete();
            $table->foreignId('channel_id')->constrained()->cascadeOnDelete();
            $table->foreignId('created_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('title', 120);
            // active = taking bets, locked = waiting for the result, resolved = paid out, cancelled = refunded
            $table->string('status', 20)->default('active');
            $table->unsignedInteger('window_seconds');
            $table->timestamp('locks_at');
            $table->unsignedBigInteger('winning_outcome_id')->nullable();
            $table->timestamp('resolved_at')->nullable();
            $table->timestamps();
            $table->index(['stream_id', 'status']);
        });

        Schema::create('prediction_outcomes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('prediction_id')->constrained()->cascadeOnDelete();
            $table->string('label', 60);
            $table->unsignedBigInteger('total_points')->default(0);
            $table->unsignedInteger('users_count')->default(0);
            $table->unsignedTinyInteger('position')->default(0);
        });

        Schema::create('prediction_entries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('prediction_id')->constrained()->cascadeOnDelete();
            $table->foreignId('prediction_outcome_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->unsignedBigInteger('points');
            $table->unsignedBigInteger('payout')->default(0);
            $table->timestamps();
            $table->unique(['prediction_id', 'user_id']); // a viewer backs one outcome
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('prediction_entries');
        Schema::dropIfExists('prediction_outcomes');
        Schema::dropIfExists('predictions');
        Schema::dropIfExists('poll_votes');
        Schema::dropIfExists('poll_options');
        Schema::dropIfExists('polls');
    }
};
