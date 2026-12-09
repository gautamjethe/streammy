<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\Channel;
use App\Services\OverlayAlerts;
use App\Models\ChannelEmote;
use App\Models\ChatMessage;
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
            ->orWhereHas('user', function ($q) use ($username) {
                $q->where('username', $username);
            })
            ->with(['user', 'currentStream.category', 'schedules.category'])
            ->first();

        if (! $channel) {
            $user = \App\Models\User::where('username', $username)->first();
            if ($user) {
                $channel = Channel::firstOrCreate(
                    ['user_id' => $user->id],
                    [
                        'name' => $user->name,
                        'slug' => $user->username,
                        'title' => $user->name . "'s Channel",
                        'stream_key' => 'live_' . bin2hex(random_bytes(16)),
                    ]
                );
                $channel->load(['user', 'currentStream.category', 'schedules.category']);
            } else {
                abort(404, 'Channel not found');
            }
        }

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

        // Upcoming scheduled streams (YouTube-style premiere waiting rooms)
        $upcomingStreams = Stream::where('channel_id', $channel->id)
            ->where('is_scheduled', true)
            ->where('is_live', false)
            ->with('category')
            ->orderBy('scheduled_for', 'asc')
            ->limit(3)
            ->get();

        // Past streams that were NOT recorded (ended broadcasts without a ready VOD)
        $canSeePrivate = $user && ($user->id === $channel->user_id || $user->isAdmin());

        // The stream that is on air right now (shown at the top of the profile)
        $liveStream = Stream::where('channel_id', $channel->id)
            ->where('is_live', true)
            ->where(function ($q) use ($canSeePrivate) {
                $q->where('visibility', 'public');
                if ($canSeePrivate) {
                    $q->orWhereIn('visibility', ['private', 'unlisted']);
                }
            })
            ->with('category')
            ->latest('started_at')
            ->first();
        $pastStreams = Stream::where('channel_id', $channel->id)
            ->where('is_live', false)
            ->where('is_scheduled', false)
            ->whereNotNull('started_at')
            ->whereNotNull('ended_at')
            ->whereDoesntHave('recordings', fn ($q) => $q->where('status', 'ready'))
            ->where(function ($q) use ($canSeePrivate) {
                $q->where('visibility', 'public');
                if ($canSeePrivate) {
                    $q->orWhere('visibility', 'private');
                }
            })
            ->with('category')
            ->orderByDesc('ended_at')
            ->limit(12)
            ->get();

        return Inertia::render('Channel/Show', [
            'channel' => $channel,
            'isFollowing' => $isFollowing,
            'isModerator' => $isModerator,
            'recordings' => $recordings,
            'liveStream' => $liveStream,
            'upcomingStreams' => $upcomingStreams,
            'pastStreams' => $pastStreams,
            'alertsEnabled' => LiveStreamController::alertsEnabled($channel, $user),
            'meta' => [
                'title' => ($liveStream ? '🔴 LIVE: ' : '').$channel->name.($liveStream ? ' - '.$liveStream->title : ''),
                'description' => $channel->description ?: ($channel->title ?: "Follow {$channel->name} to get notified when they go live."),
                'image' => $channel->banner_url ?: $channel->avatar_url,
                'type' => 'profile',
            ],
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

        // OBS overlays: follower alert + goal bar
        rescue(fn () => $following ? OverlayAlerts::followed($channel, $user) : OverlayAlerts::goalChanged($channel), report: true);

        return response()->json([
            'following' => $following,
            'followers_count' => $channel->followers_count,
            // New follows start with go-live alerts on
            'notifications_enabled' => $following ? true : null,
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

    public function watchVod(string $id): Response|\Illuminate\Http\RedirectResponse
    {
        // 1. Look up by unique 8-character alphanumeric slug (e.g. /videos/v8n2k9lq)
        $recording = Recording::with(['channel.user', 'stream'])->where('unique_id', $id)->first();

        if (! $recording) {
            // Fallback for numeric ID: redirect to the canonical unique-id URL
            if (is_numeric($id)) {
                $recording = Recording::with(['channel.user', 'stream'])->find((int) $id);
                if ($recording && ! empty($recording->unique_id)) {
                    return redirect()->route('vod.watch', ['id' => $recording->unique_id]);
                }
            }
        }

        if (! $recording) {
            abort(404, 'Video recording not found.');
        }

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

        $videoStart = self::videoStartTime($recording);

        // Chapters: each category the broadcast was in, as a position in this video
        $chapters = [];
        if ($recording->stream && $videoStart) {
            $length = max(0, (int) $recording->duration_seconds);
            foreach ($recording->stream->chapters()->get() as $chapter) {
                $offset = (int) $videoStart->diffInSeconds($chapter->started_at, false);
                if ($length > 0 && $offset >= $length) {
                    continue; // happened after this recording file ended (e.g. after a reconnect)
                }
                $chapters[] = ['title' => $chapter->title, 'offset_seconds' => max(0, $offset)];
            }
            // Two chapters before the video starts collapse into the one shown at 0:00
            $chapters = collect($chapters)->reverse()->unique('offset_seconds')->reverse()->values()->all();
        }

        return Inertia::render('Channel/WatchVod', [
            'recording' => $recording,
            'channel' => $recording->channel,
            'relatedRecordings' => $relatedRecordings,
            'chapters' => count($chapters) > 1 ? $chapters : [],
            'emotes' => ChannelEmote::forChannel($recording->channel_id),
            'chatReplayAvailable' => $videoStart !== null
                && ChatMessage::where('stream_id', $recording->stream_id)->where('is_deleted', false)->exists(),
            'meta' => [
                'title' => $recording->title.' - '.$recording->channel->name,
                'description' => $recording->description ?: 'Past broadcast from '.$recording->channel->name.'.',
                'image' => $recording->thumbnail_url ?: $recording->channel->banner_url ?: $recording->channel->avatar_url,
                'type' => 'video.other',
                'noindex' => $recording->visibility === 'private',
            ],
        ]);
    }

    /**
     * Chat replay for a past broadcast: messages posted between from..to seconds into the video,
     * each with its position in the video. The player loads it a few minutes at a time.
     */
    public function chatReplay(Request $request, string $id): JsonResponse
    {
        $recording = Recording::with(['channel', 'stream'])->where('unique_id', $id)->firstOrFail();

        $user = Auth::user();
        if ($recording->visibility === 'private' && (! $user || ($user->id !== $recording->channel->user_id && ! $user->isAdmin()))) {
            abort(403, 'This recording is private.');
        }

        $validated = $request->validate([
            'from' => 'required|integer|min:0',
            'to' => 'required|integer|gt:from',
        ]);
        $from = (int) $validated['from'];
        $to = min((int) $validated['to'], $from + 900); // at most 15 minutes per request

        $videoStart = self::videoStartTime($recording);
        if (! $videoStart) {
            return response()->json(['messages' => []]);
        }

        $messages = ChatMessage::where('stream_id', $recording->stream_id)
            ->where('is_deleted', false)
            ->whereBetween('created_at', [$videoStart->copy()->addSeconds($from), $videoStart->copy()->addSeconds($to)])
            ->with(['user:id,name,username,avatar_url', 'parent.user:id,username'])
            ->orderBy('created_at')->orderBy('id')
            ->limit(3000)
            ->get(['id', 'user_id', 'reply_to_id', 'message', 'badge', 'is_highlighted', 'created_at'])
            ->map(fn (ChatMessage $m) => [
                'id' => $m->id,
                'message' => $m->message,
                'badge' => $m->badge,
                'is_highlighted' => $m->is_highlighted,
                'user' => $m->user,
                'reply_to' => $m->reply_to,
                'offset_seconds' => (int) $videoStart->diffInSeconds($m->created_at),
            ]);

        return response()->json(['messages' => $messages, 'from' => $from, 'to' => $to]);
    }

    /** Moment the recording file starts (older recordings: the stream's start time). */
    private static function videoStartTime(Recording $recording): ?\Illuminate\Support\Carbon
    {
        return $recording->started_at ?? $recording->stream?->started_at;
    }
}
