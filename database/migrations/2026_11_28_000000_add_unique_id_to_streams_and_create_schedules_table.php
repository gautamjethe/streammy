<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    public function up(): void
    {
        // 1. Add unique_id to streams table
        Schema::table('streams', function (Blueprint $table) {
            $table->string('unique_id', 12)->nullable()->unique()->after('id');
        });

        // Populate existing streams with 8-character unique alphanumeric strings
        $existingStreams = DB::table('streams')->get();
        foreach ($existingStreams as $stream) {
            DB::table('streams')
                ->where('id', $stream->id)
                ->update(['unique_id' => Str::lower(Str::random(8))]);
        }

        // Make unique_id non-nullable now that all records have values
        Schema::table('streams', function (Blueprint $table) {
            $table->string('unique_id', 12)->nullable(false)->change();
        });

        // 2. Create channel_schedules table for streamer weekly schedule management
        Schema::create('channel_schedules', function (Blueprint $table) {
            $table->id();
            $table->foreignId('channel_id')->constrained()->cascadeOnDelete();
            $table->enum('day_of_week', ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']);
            $table->time('start_time');
            $table->time('end_time');
            $table->string('title')->nullable();
            $table->foreignId('category_id')->nullable()->constrained()->nullOnDelete();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('channel_schedules');
        Schema::table('streams', function (Blueprint $table) {
            $table->dropColumn('unique_id');
        });
    }
};
