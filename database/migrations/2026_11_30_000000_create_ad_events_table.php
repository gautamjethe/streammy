<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * One row per ad lifecycle event reported by the player (request, impression, quartiles, skip, error...).
     */
    public function up(): void
    {
        Schema::create('ad_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('stream_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('event', 24);
            $table->string('placement', 10);
            $table->unsignedSmallInteger('error_code')->nullable();
            $table->string('message', 255)->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['created_at', 'event']);
            $table->index(['stream_id', 'event']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('ad_events');
    }
};
