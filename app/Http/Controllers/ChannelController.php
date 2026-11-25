<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\Channel;
use App\Models\Recording;
use App\Models\Stream;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Inertia\Response;

class ChannelController extends Controller
{
    public function show(string $username): Response
    {
        $channel = Channel::where('slug', $username)
            ->with(['user', 'currentStream.category'])
            ->firstOrFail();

        $user = Auth::user();
        $isFollowing = $channel->isFollowedBy($user);
        $isModerator = $channel->isModeratedBy($user);

        // Past Broadcasts (VODs)
        $recordings = Recording::where('channel_id', $channel->id)
            ->where('status', 'ready')
            ->where(function ($q) use ($user, $channel) {
                $q->where('visibility', 'public');
                if ($user && ($user->id === $channel->user_id || $user->isAdmin())) {
                    $q->orWhere('visibility', 'private');
                }
            })
            ->orderByDesc('created_at')
            ->paginate(6);

        return Inertia::render('Channel/Show', [
            'channel' => $channel,
            'isFollowing' => $isFollowing,
            'isModerator' => $isModerator,
            'recordings' => $recordings,
        ]);
    }

    public function follow(string $username): JsonResponse
    {
        $user = Auth::user();
        if (! $user) {
            return response()->json(['message' => 'Please login to follow channels.'], 401);
        }

        $channel = Channel::where('slug', $username)->firstOrFail();

        if ($channel->user_id === $user->id) {
            return response()->json(['message' => 'You cannot follow your own channel.'], 422);
        }

        $exists = $channel->followers()->where('user_id', $user->id)->exists();

        if ($exists) {
            $channel->followers()->detach($user->id);
            $channel->decrement('followers_count');
            $following = false;
        } else {
            $channel->followers()->attach($user->id);
            $channel->increment('followers_count');
            $following = true;
        }

        AuditLog::log($following ? 'channel_followed' : 'channel_unfollowed', 'channel', $channel->id, null, $user->id);

        return response()->json([
            'following' => $following,
            'followers_count' => $channel->followers_count,
        ]);
    }

    public function videos(string $username): Response
    {
        $channel = Channel::where('slug', $username)->with('user')->firstOrFail();
        $user = Auth::user();

        $recordings = Recording::where('channel_id', $channel->id)
            ->where('status', 'ready')
            ->where(function ($q) use ($user, $channel) {
                $q->where('visibility', 'public');
                if ($user && ($user->id === $channel->user_id || $user->isAdmin())) {
                    $q->orWhere('visibility', 'private');
                }
            })
            ->orderByDesc('created_at')
            ->paginate(12);

        return Inertia::render('Channel/Videos', [
            'channel' => $channel,
            'recordings' => $recordings,
        ]);
    }

    public function watchVod(int $id): Response
    {
        $recording = Recording::with(['channel.user', 'stream'])->findOrFail($id);
        $user = Auth::user();

        // Check privacy access
        if ($recording->visibility === 'private') {
            if (! $user || ($user->id !== $recording->channel->user_id && ! $user->isAdmin())) {
                abort(403, 'This recording is private.');
            }
        }

        $recording->increment('views_count');

        // Related VODs
        $relatedRecordings = Recording::where('channel_id', $recording->channel_id)
            ->where('id', '!=', $recording->id)
            ->where('status', 'ready')
            ->where('visibility', 'public')
            ->limit(4)
            ->get();

        return Inertia::render('Channel/WatchVod', [
            'recording' => $recording,
            'channel' => $recording->channel,
            'relatedRecordings' => $relatedRecordings,
        ]);
    }
}
