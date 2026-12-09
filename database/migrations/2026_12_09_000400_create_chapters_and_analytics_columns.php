<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Chapters: one row each time a live stream starts or changes category
        Schema::create('stream_chapters', function (Blueprint $table) {
            $table->id();
            $table->foreignId('stream_id')->constrained()->cascadeOnDelete();
            $table->foreignId('category_id')->nullable()->constrained()->nullOnDelete();
            $table->string('title', 150);
            $table->timestamp('started_at');
            $table->timestamps();
            $table->index(['stream_id', 'started_at']);
        });

        // When the recording file actually starts: lines chat replay and chapters up with the video
        Schema::table('recordings', function (Blueprint $table) {
            $table->timestamp('started_at')->nullable()->after('duration_seconds');
        });

        // Detailed analytics
        Schema::table('stream_analytics', function (Blueprint $table) {
            $table->unsignedInteger('chat_messages_count')->default(0)->after('viewers_count');
        });

        Schema::table('viewer_sessions', function (Blueprint $table) {
            $table->unsignedInteger('watch_seconds')->default(0)->after('last_heartbeat_at');
            // Where the viewer came from: direct, home, browse, following, category, search, channel, external:<domain>
            $table->string('source', 80)->nullable()->after('watch_seconds');
        });
    }

    public function down(): void
    {
        Schema::table('viewer_sessions', fn (Blueprint $table) => $table->dropColumn(['watch_seconds', 'source']));
        Schema::table('stream_analytics', fn (Blueprint $table) => $table->dropColumn('chat_messages_count'));
        Schema::table('recordings', fn (Blueprint $table) => $table->dropColumn('started_at'));
        Schema::dropIfExists('stream_chapters');
    }
};
