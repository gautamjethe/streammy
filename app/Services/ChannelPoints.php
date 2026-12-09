<?php

namespace App\Services;

use App\Exceptions\InsufficientPointsException;
use App\Models\Channel;
use App\Models\ChannelPointBalance;
use App\Models\ChannelPointTransaction;
use App\Models\Stream;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;

/**
 * Channel points: earned per channel by watching it live, spent on rewards and predictions.
 * Every change locks the balance row and is written to the ledger, so double clicks, several tabs
 * or parallel requests can never spend points twice or go below zero.
 */
class ChannelPoints
{
    /** Viewers earn points once per interval of live watching. */
    public const WATCH_INTERVAL_SECONDS = 300;

    /** A longer gap than this since the last award means the viewer left: start a fresh interval. */
    public const WATCH_GAP_SECONDS = 600;

    public static function balance(Channel $channel, ?User $user): int
    {
        if (! $user) {
            return 0;
        }

        return (int) ChannelPointBalance::where('channel_id', $channel->id)->where('user_id', $user->id)->value('balance');
    }

    /** Called from the viewer heartbeat (every ~30s). Returns the points awarded (0 most of the time). */
    public static function awardWatchTime(Stream $stream, ?User $user): int
    {
        $channel = $stream->channel;
        if (! $user || ! $channel || ! $channel->points_enabled || ! $stream->is_live
            || $channel->user_id === $user->id || $user->is_banned) {
            return 0;
        }

        return DB::transaction(function () use ($channel, $user) {
            $row = self::lockedRow($channel->id, $user->id);
            $now = now();
            $last = $row->last_watch_award_at;

            if (! $last || $last->diffInSeconds($now) > self::WATCH_GAP_SECONDS) {
                $row->update(['last_watch_award_at' => $now]);

                return 0;
            }

            if ($last->diffInSeconds($now) < self::WATCH_INTERVAL_SECONDS) {
                return 0;
            }

            $amount = max(1, (int) $channel->points_per_interval);
            $row->update([
                'balance' => $row->balance + $amount,
                'lifetime_earned' => $row->lifetime_earned + $amount,
                'last_watch_award_at' => $now,
            ]);
            self::log($channel->id, $user->id, $amount, 'watch', 'Watched live');

            return $amount;
        });
    }

    /** Add points (payouts, refunds). Must run inside the caller's transaction or on its own. */
    public static function credit(int $channelId, int $userId, int $amount, string $type, string $description, ?Model $reference = null): int
    {
        return DB::transaction(function () use ($channelId, $userId, $amount, $type, $description, $reference) {
            $row = self::lockedRow($channelId, $userId);
            $row->update(['balance' => $row->balance + $amount]);
            self::log($channelId, $userId, $amount, $type, $description, $reference);

            return $row->balance;
        });
    }

    /**
     * Take points away. Throws when the balance is too low (nothing changes in that case).
     *
     * @throws InsufficientPointsException
     */
    public static function debit(int $channelId, int $userId, int $amount, string $type, string $description, ?Model $reference = null): int
    {
        return DB::transaction(function () use ($channelId, $userId, $amount, $type, $description, $reference) {
            $row = self::lockedRow($channelId, $userId);
            if ($row->balance < $amount) {
                throw new InsufficientPointsException($row->balance, $amount);
            }

            $row->update(['balance' => $row->balance - $amount]);
            self::log($channelId, $userId, -$amount, $type, $description, $reference);

            return $row->balance;
        });
    }

    private static function lockedRow(int $channelId, int $userId): ChannelPointBalance
    {
        // insertOrIgnore avoids a race between two "first ever" requests of the same viewer
        ChannelPointBalance::insertOrIgnore([
            'channel_id' => $channelId,
            'user_id' => $userId,
            'balance' => 0,
            'lifetime_earned' => 0,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return ChannelPointBalance::where('channel_id', $channelId)->where('user_id', $userId)->lockForUpdate()->firstOrFail();
    }

    private static function log(int $channelId, int $userId, int $amount, string $type, string $description, ?Model $reference = null): void
    {
        ChannelPointTransaction::create([
            'channel_id' => $channelId,
            'user_id' => $userId,
            'amount' => $amount,
            'type' => $type,
            'description' => mb_substr($description, 0, 255),
            'reference_type' => $reference?->getMorphClass(),
            'reference_id' => $reference?->getKey(),
        ]);
    }
}
