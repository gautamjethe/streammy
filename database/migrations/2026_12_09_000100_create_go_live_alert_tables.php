<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Go-live alerts: email + browser push when a followed channel starts streaming.
     */
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->boolean('notify_live_email')->default(true)->after('bio');
            $table->boolean('notify_live_push')->default(true)->after('notify_live_email');
        });

        // Per-channel bell: a follower can keep following but mute that channel's alerts
        Schema::table('followers', function (Blueprint $table) {
            $table->boolean('notifications_enabled')->default(true)->after('user_id');
        });

        // Followers are alerted once per broadcast, never again on an OBS reconnect
        Schema::table('streams', function (Blueprint $table) {
            $table->timestamp('live_notified_at')->nullable()->after('started_at');
        });

        // Browser push subscriptions (one per browser/device)
        Schema::create('push_subscriptions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('endpoint', 500);
            $table->string('endpoint_hash', 64)->unique();
            $table->string('public_key');
            $table->string('auth_token');
            $table->string('content_encoding', 20)->default('aes128gcm');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('push_subscriptions');
        Schema::table('streams', fn (Blueprint $table) => $table->dropColumn('live_notified_at'));
        Schema::table('followers', fn (Blueprint $table) => $table->dropColumn('notifications_enabled'));
        Schema::table('users', fn (Blueprint $table) => $table->dropColumn(['notify_live_email', 'notify_live_push']));
    }
};
