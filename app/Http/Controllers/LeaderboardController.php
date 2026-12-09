<?php

namespace App\Http\Controllers;

use App\Models\ChannelPointBalance;
use App\Models\ChatMessage;
use App\Models\Stream;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/** "Top chatters this stream" and the channel's points leaderboard, shown on the watch page. */
class LeaderboardController extends Controller
{
    public const LIMIT = 10;

    public function show(Request $request, int $streamId): JsonResponse
    {
        $stream = Stream::with('channel:id,user_id,points_enabled,points_name')->findOrFail($streamId);
        $channel = $stream->channel;

        // Same for every viewer: cached briefly so a busy stream doesn't run these on every page
        $boards = Cache::remember("leaderboards:{$stream->id}", now()->addSeconds(30), function () use ($stream, $channel) {
            $chatters = ChatMessage::where('stream_id', $stream->id)->where('is_deleted', false)
                ->where('user_id', '!=', $channel->user_id)
                ->groupBy('user_id')
                ->select('user_id', DB::raw('COUNT(*) as messages'))
                ->orderByDesc('messages')->orderBy('user_id')
                ->limit(self::LIMIT)->get();

            $points = $channel->points_enabled
                ? ChannelPointBalance::where('channel_id', $channel->id)->where('balance', '>', 0)
                    ->orderByDesc('balance')->orderBy('user_id')
                    ->limit(self::LIMIT)->get(['user_id', 'balance'])
                : collect();

            $users = User::whereIn('id', $chatters->pluck('user_id')->merge($points->pluck('user_id'))->unique())
                ->where('is_banned', false)
                ->get(['id', 'username', 'avatar_url'])->keyBy('id');

            $row = fn ($userId, $value) => ($u = $users->get($userId))
                ? ['user_id' => $u->id, 'username' => $u->username, 'avatar_url' => $u->avatar_url, 'value' => (int) $value]
                : null;

            return [
                'top_chatters' => $chatters->map(fn ($c) => $row($c->user_id, $c->messages))->filter()->values()->all(),
                'points' => $points->map(fn ($p) => $row($p->user_id, $p->balance))->filter()->values()->all(),
            ];
        });

        // Where the viewer stands, even outside the top 10
        $me = null;
        if ($user = $request->user()) {
            $myMessages = ChatMessage::where('stream_id', $stream->id)->where('is_deleted', false)->where('user_id', $user->id)->count();
            $myBalance = $channel->points_enabled
                ? (int) ChannelPointBalance::where('channel_id', $channel->id)->where('user_id', $user->id)->value('balance')
                : 0;
            $me = [
                'messages' => $myMessages,
                'points' => $myBalance,
                'points_rank' => $myBalance > 0
                    ? ChannelPointBalance::where('channel_id', $channel->id)->where('balance', '>', $myBalance)->count() + 1
                    : null,
            ];
        }

        return response()->json([
            ...$boards,
            'points_enabled' => (bool) $channel->points_enabled,
            'points_name' => $channel->points_name,
            'me' => $me,
        ]);
    }
}
