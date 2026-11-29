<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Email verification is now required for new signups. Accounts that already exist were created
 * before verification existed, so they are marked verified to avoid locking anyone out.
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::table('users')
            ->whereNull('email_verified_at')
            ->update(['email_verified_at' => now()]);
    }

    public function down(): void
    {
        // Irreversible on purpose: we cannot know which accounts were unverified before.
    }
};
