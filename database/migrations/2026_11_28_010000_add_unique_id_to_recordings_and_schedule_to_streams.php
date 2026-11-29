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
        // 1. Add unique_id to recordings table
        if (! Schema::hasColumn('recordings', 'unique_id')) {
            Schema::table('recordings', function (Blueprint $table) {
                $table->string('unique_id', 12)->nullable()->unique()->after('id');
            });

            // Populate existing recordings with unique 8-character slugs
            $existing = DB::table('recordings')->get();
            foreach ($existing as $item) {
                DB::table('recordings')
                    ->where('id', $item->id)
                    ->update(['unique_id' => Str::lower(Str::random(8))]);
            }
        }

        // 2. Add YouTube-style scheduled stream support to streams table
        if (! Schema::hasColumn('streams', 'scheduled_for')) {
            Schema::table('streams', function (Blueprint $table) {
                $table->timestamp('scheduled_for')->nullable()->after('ended_at');
                $table->boolean('is_scheduled')->default(false)->after('is_live');
            });
        }
    }

    public function down(): void
    {
        Schema::table('streams', function (Blueprint $table) {
            $table->dropColumn(['scheduled_for', 'is_scheduled']);
        });

        Schema::table('recordings', function (Blueprint $table) {
            $table->dropColumn('unique_id');
        });
    }
};
