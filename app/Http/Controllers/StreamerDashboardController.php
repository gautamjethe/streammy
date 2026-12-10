<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\Category;
use App\Models\Channel;
use App\Models\ChatBan;
use App\Models\Recording;
use App\Models\Stream;
use App\Models\StreamAnalytic;
use App\Models\StreamKey;
use App\Services\MediaMtxService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class StreamerDashboardController extends Controller
{
    /**
     * Dashboard Overview
     */
    public function overview(Request $request): Response
    {
        $user = Auth::user();
        $channel = $user->channel ?? Channel::firstOrCreate(
            ['user_id' => $user->id],
            ['name' => $user->name, 'slug' => $user->username, 'title' => $user->name . "'s Channel"]
        );

        $currentStream = $channel->currentStream;
        $totalStreams = Stream::where('channel_id', $channel->id)->count();
        $totalRecordings = Recording::where('channel_id', $channel->id)->count();
        $peakViewers = Stream::where('channel_id', $channel->id)->max('peak_viewers') ?? 0;
        $totalViews = Stream::where('channel_id', $channel->id)->sum('total_views');

        // Recent streams
        $recentStreams = Stream::where('channel_id', $channel->id)
            ->with('category')
            ->orderByDesc('id')
            ->limit(5)
            ->get();

        // Recent recordings (VODs)
        $recentRecordings = Recording::where('channel_id', $channel->id)
            ->orderByDesc('id')
            ->limit(5)
            ->get();

        // Analytics chart data (real calculation for last 7 days)
        $chartData = [];
        for ($i = 6; $i >= 0; $i--) {
            $date = now()->subDays($i);
            $dayName = $date->format('D');
            $dateStr = $date->format('Y-m-d');

            $dayStreams = Stream::where('channel_id', $channel->id)
                ->whereDate('created_at', $dateStr)
                ->get();

            $dayViewers = $dayStreams->max('peak_viewers') ?? 0;
            $hours = 0.0;
            foreach ($dayStreams as $ds) {
                if ($ds->started_at && $ds->ended_at) {
                    $hours += round($ds->started_at->diffInMinutes($ds->ended_at) / 60, 1);
                } elseif ($ds->is_live && $ds->started_at) {
                    $hours += round($ds->started_at->diffInMinutes(now()) / 60, 1);
                }
            }

            $chartData[] = [
                'day' => $dayName,
                'date' => $date->format('M j'),
                'viewers' => (int) $dayViewers,
                'hours' => (float) $hours,
            ];
        }

        $mediaMtxStatus = self::checkMediaMtxStatus();

        // Period stats for the 7 / 30 / 90 day switch, compared with the period before
        $range = in_array((int) $request->query('range'), [7, 30, 90], true) ? (int) $request->query('range') : 30;
        $now = now();
        $periodStart = $now->copy()->subDays($range);
        $prevStart = $now->copy()->subDays($range * 2);
        $current = $this->periodStats($channel, $periodStart, $now);
        $previous = $this->periodStats($channel, $prevStart, $periodStart);

        // Peak viewers for the last 12 streams (oldest first)
        $peakSeries = Stream::where('channel_id', $channel->id)
            ->whereNotNull('started_at')
            ->orderByDesc('started_at')
            ->limit(12)
            ->get(['id', 'title', 'started_at', 'peak_viewers'])
            ->reverse()->values()
            ->map(fn (Stream $s) => [
                'id' => $s->id,
                'title' => $s->title,
                'date' => $s->started_at->toIso8601String(),
                'peak' => (int) $s->peak_viewers,
            ]);

        // Recent streams table: length, peak and followers gained while live
        $streamRows = Stream::where('channel_id', $channel->id)
            ->whereNotNull('started_at')
            ->orderByDesc('started_at')
            ->limit(6)
            ->get(['id', 'unique_id', 'title', 'is_live', 'started_at', 'ended_at', 'peak_viewers'])
            ->map(fn (Stream $s) => [
                'id' => $s->id,
                'unique_id' => $s->unique_id,
                'title' => $s->title,
                'is_live' => (bool) $s->is_live,
                'started_at' => $s->started_at->toIso8601String(),
                'duration_seconds' => (int) $s->started_at->diffInSeconds($s->ended_at ?? now()),
                'peak' => (int) $s->peak_viewers,
                'new_followers' => $channel->followers()
                    ->wherePivot('created_at', '>=', $s->started_at)
                    ->wherePivot('created_at', '<=', $s->ended_at ?? now())
                    ->count(),
            ]);

        return Inertia::render('Dashboard/Overview', [
            'range' => $range,
            'periodStats' => ['current' => $current, 'previous' => $previous],
            'peakSeries' => $peakSeries,
            'streamRows' => $streamRows,
            'channel' => $channel,
            'currentStream' => $currentStream,
            'stats' => [
                'followers' => $channel->followers_count,
                'totalViews' => $totalViews,
                'peakViewers' => $peakViewers,
                'totalStreams' => $totalStreams,
                'totalRecordings' => $totalRecordings,
                'isLive' => $channel->is_live,
            ],
            'recentStreams' => $recentStreams,
            'recentRecordings' => $recentRecordings,
            'chartData' => $chartData,
            'mediaMtxStatus' => $mediaMtxStatus,
        ]);
    }

    /**
     * Followers gained, average concurrent viewers, hours watched and chat messages between two dates.
     *
     * @return array{new_followers:int, avg_viewers:int, watch_hours:float, chat_messages:int}
     */
    private function periodStats(Channel $channel, \Carbon\CarbonInterface $from, \Carbon\CarbonInterface $to): array
    {
        $streams = Stream::where('channel_id', $channel->id)
            ->whereNotNull('started_at')
            ->whereBetween('started_at', [$from, $to])
            ->get(['id', 'started_at', 'ended_at']);
        $ids = $streams->pluck('id');

        $watchSeconds = (int) \App\Models\ViewerSession::whereIn('stream_id', $ids)->sum('watch_seconds');
        $streamSeconds = $streams->sum(fn (Stream $s) => (int) $s->started_at->diffInSeconds($s->ended_at ?? now()));

        return [
            'new_followers' => $channel->followers()->wherePivot('created_at', '>=', $from)->wherePivot('created_at', '<', $to)->count(),
            // Average concurrent viewers = total time watched / total time live
            'avg_viewers' => $streamSeconds > 0 ? (int) round($watchSeconds / $streamSeconds) : 0,
            'watch_hours' => round($watchSeconds / 3600, 1),
            'chat_messages' => \App\Models\ChatMessage::whereIn('stream_id', $ids)->count(),
        ];
    }

    /**
     * Create / Edit Stream Form
     */
    public function createStream(): Response
    {
        $user = Auth::user();
        $channel = $user->channel;
        $categories = Category::where('is_visible', true)->orderBy('name')->get();
        $activeStream = $channel?->currentStream;

        $upcomingStreams = Stream::where('channel_id', $channel->id)
            ->where('is_scheduled', true)
            ->where('is_live', false)
            ->with('category')
            ->orderBy('scheduled_for', 'asc')
            ->get();

        return Inertia::render('Dashboard/CreateStream', [
            'channel' => $channel,
            'categories' => $categories,
            'activeStream' => $activeStream,
            'upcomingStreams' => $upcomingStreams,
        ]);
    }

    /**
     * Store or update stream configuration
     */
    public function storeStream(Request $request): RedirectResponse
    {
        $user = Auth::user();
        $channel = $user->channel;

        $validated = $request->validate([
            'title' => 'required|string|max:150',
            'category_id' => 'nullable|exists:categories,id',
            'description' => 'nullable|string|max:1000',
            'language' => 'required|string|max:10',
            'tags' => 'nullable|array',
            'tags.*' => 'string|max:30',
            'thumbnail_url' => 'nullable|url|max:255',
            'visibility' => 'required|in:public,unlisted,private',
            'recording_enabled' => 'required|boolean', // "Save past broadcast"
            'is_scheduled' => 'nullable|boolean',
            'scheduled_for' => 'nullable|date',
        ]);

        // If scheduling a stream for later (YouTube-style premiere)
        if (! empty($validated['is_scheduled']) && ! empty($validated['scheduled_for'])) {
            // Cannot schedule if channel is currently live
            if ($channel->is_live) {
                return back()->withErrors([
                    'is_scheduled' => 'You cannot schedule a new stream while your channel is live. Please end your current broadcast first.',
                ])->with('error', 'You currently have an active live stream. You cannot schedule another stream until it ends.');
            }

            // Cannot schedule if another scheduled stream already exists
            $existingScheduled = Stream::where('channel_id', $channel->id)
                ->where('is_scheduled', true)
                ->where('is_live', false)
                ->first();

            if ($existingScheduled) {
                return back()->withErrors([
                    'is_scheduled' => "You already have a scheduled stream ('{$existingScheduled->title}'). You cannot create another stream until it finishes or is cancelled.",
                ])->with('error', "You already have a scheduled stream ('{$existingScheduled->title}'). You cannot create another one until it finishes or is cancelled.");
            }

            $stream = Stream::create([
                'channel_id' => $channel->id,
                'unique_id' => Str::lower(Str::random(8)),
                'category_id' => $validated['category_id'] ?? null,
                'title' => $validated['title'],
                'description' => $validated['description'] ?? null,
                'language' => $validated['language'],
                'tags' => $validated['tags'] ?? ['Gaming'],
                'thumbnail_url' => $validated['thumbnail_url'] ?? null,
                'visibility' => $validated['visibility'],
                'recording_enabled' => $validated['recording_enabled'],
                'is_live' => false,
                'is_scheduled' => true,
                'scheduled_for' => $validated['scheduled_for'],
            ]);

            AuditLog::log('stream_scheduled', 'stream', $stream->id, [
                'scheduled_for' => $stream->scheduled_for,
            ], $user->id);

            // Queue worker auto-activation when scheduled_for date & time arrives
            if ($stream->scheduled_for) {
                \App\Jobs\GoLiveScheduledStreamJob::dispatch($stream->id)->delay($stream->scheduled_for);
            }

            return back()->with('success', 'Stream scheduled successfully! Shareable link: /stream/' . $stream->unique_id);
        }

        // If configuring an instant stream and channel is not currently live:
        // Prevent creating an instant stream if there is already an upcoming scheduled stream
        if (! $channel->is_live) {
            $existingScheduled = Stream::where('channel_id', $channel->id)
                ->where('is_scheduled', true)
                ->where('is_live', false)
                ->first();

            if ($existingScheduled) {
                return back()->withErrors([
                    'title' => "You already have a scheduled stream ('{$existingScheduled->title}'). You cannot create another stream until it finishes or is cancelled.",
                ])->with('error', "You already have a scheduled stream ('{$existingScheduled->title}'). Please start it or cancel it before creating another stream.");
            }
        }

        $streamData = [
            'category_id' => $validated['category_id'] ?? null,
            'title' => $validated['title'],
            'description' => $validated['description'] ?? null,
            'language' => $validated['language'],
            'tags' => $validated['tags'] ?? ['Gaming'],
            'thumbnail_url' => $validated['thumbnail_url'] ?? null,
            'visibility' => $validated['visibility'],
            'recording_enabled' => $validated['recording_enabled'],
        ];

        // Channel is broadcasting right now: just update the details of the live stream.
        if ($channel->is_live) {
            $liveStream = Stream::where('channel_id', $channel->id)->where('is_live', true)->latest('id')->first();

            if ($liveStream) {
                $liveStream->update($streamData);
                $channel->update(['title' => $validated['title'], 'current_stream_id' => $liveStream->id]);

                AuditLog::log('stream_configured', 'stream', $liveStream->id, [
                    'recording_enabled' => $liveStream->recording_enabled,
                ], $user->id);

                return back()->with('success', 'Live stream details updated.');
            }
        }

        // Instant stream: create the stream right now (with its own /stream/{unique_id} link).
        // If an instant stream was already created but never went live, update it instead of
        // creating duplicates. Ended streams are never touched.
        $stream = Stream::where('channel_id', $channel->id)
            ->where('is_live', false)
            ->where('is_scheduled', false)
            ->whereNull('started_at')
            ->whereNull('ended_at')
            ->latest('id')
            ->first();

        if ($stream) {
            $stream->update($streamData);
            $created = false;
        } else {
            $stream = Stream::create($streamData + [
                'channel_id' => $channel->id,
                'is_live' => false,
                'is_scheduled' => false,
            ]);
            $created = true;
        }

        $channel->update([
            'title' => $validated['title'],
            'current_stream_id' => $stream->id,
        ]);

        AuditLog::log($created ? 'stream_created' : 'stream_configured', 'stream', $stream->id, [
            'recording_enabled' => $stream->recording_enabled,
        ], $user->id);

        // The stream goes LIVE automatically as soon as OBS starts publishing to MediaMTX.
        return redirect()->route('stream.watch.code', ['code' => $stream->unique_id])
            ->with('success', ($created ? 'Stream created!' : 'Stream updated!') . ' Start broadcasting from OBS and it will go LIVE automatically.');
    }

    /**
     * Broadcaster End Stream Action
     */
    public function endStream(Request $request): RedirectResponse
    {
        $user = Auth::user();
        $channel = $user->channel;

        if (! $channel) {
            return back()->with('error', 'Channel not found.');
        }

        // Finalize all active live streams for this channel
        $liveStreams = Stream::where('channel_id', $channel->id)->where('is_live', true)->get();
        foreach ($liveStreams as $liveStream) {
            $liveStream->update([
                'is_live' => false,
                'ended_at' => now(),
                'current_viewers' => 0,
            ]);

            // The VOD entry is created from the REAL recording file: when MediaMTX finishes writing it
            // (publisher disconnected) the VPS calls /api/mediamtx/recording-complete.
        }

        // Cancel instant streams that were created but never went live (no VOD, nothing to keep)
        $cancelledPending = Stream::where('channel_id', $channel->id)
            ->where('is_live', false)
            ->where('is_scheduled', false)
            ->whereNull('started_at')
            ->whereNull('ended_at')
            ->delete();

        $channel->update([
            'is_live' => false,
            'current_stream_id' => null,
        ]);

        AuditLog::log('stream_ended_by_broadcaster', 'channel', $channel->id, [], $user->id);

        if ($liveStreams->isEmpty() && $cancelledPending > 0) {
            return redirect()->route('dashboard.create-stream')->with('success', 'Stream cancelled.');
        }

        return back()->with('success', 'Live stream ended successfully.');
    }

    /**
     * Stream & OBS Settings (RTMP URLs, 4 Output qualities guide, Stream key management)
     */
    public function streamSettings(): Response
    {
        $user = Auth::user();
        $channel = $user->channel;
        $streamKey = $channel?->streamKey;

        $rtmpHost = config('services.mediamtx.host', 'stream.example.com');
        $rtmpPort = config('services.mediamtx.rtmp_port', 1935);
        $rtmpServerUrl = "rtmp://{$rtmpHost}:{$rtmpPort}";

        $channelSlug = $channel->slug;

        $obsPaths = [
            [
                'quality' => '1080p',
                'path' => "{$channelSlug}_1080",
                'resolution' => '1920x1080',
                'bitrate' => '4500 Kbps',
                'fps' => '30 / 60',
                'keyframe' => '2 seconds',
                'audioBitrate' => '128 Kbps',
                'recorded' => 'Yes (if recording enabled)',
            ],
            [
                'quality' => '720p',
                'path' => "{$channelSlug}_720",
                'resolution' => '1280x720',
                'bitrate' => '2500 Kbps',
                'fps' => '30',
                'keyframe' => '2 seconds',
                'audioBitrate' => '128 Kbps',
                'recorded' => 'No',
            ],
            [
                'quality' => '480p',
                'path' => "{$channelSlug}_480",
                'resolution' => '854x480',
                'bitrate' => '1200 Kbps',
                'fps' => '30',
                'keyframe' => '2 seconds',
                'audioBitrate' => '128 Kbps',
                'recorded' => 'No',
            ],
            [
                'quality' => '360p',
                'path' => "{$channelSlug}_360",
                'resolution' => '640x360',
                'bitrate' => '700 Kbps',
                'fps' => '30',
                'keyframe' => '2 seconds',
                'audioBitrate' => '128 Kbps',
                'recorded' => 'No',
            ],
        ];

        return Inertia::render('Dashboard/StreamSettings', [
            'channel' => $channel,
            'maskedKey' => $streamKey?->masked_key ?? 'live_sk_••••••••••••',
            'rtmpServerUrl' => $rtmpServerUrl,
            'obsPaths' => $obsPaths,
            // Recently confirmed password/2FA: key actions are one click (no prompt) for a few minutes
            'identityConfirmed' => (int) request()->session()->get('auth.identity_confirmed_at', 0)
                > now()->subMinutes(self::IDENTITY_CONFIRMATION_MINUTES)->timestamp,
        ]);
    }

    /** After confirming who they are, a streamer can manage their key with one click for this long. */
    public const IDENTITY_CONFIRMATION_MINUTES = 15;

    /**
     * Sensitive stream-key actions need proof it's really the owner: the account password, plus a
     * two-factor code when 2FA is on. Once confirmed, further actions skip the prompt for a few minutes.
     * Returns null when confirmed, or the error response to send back.
     */
    private function confirmIdentity(Request $request): ?JsonResponse
    {
        $confirmedAt = (int) $request->session()->get('auth.identity_confirmed_at', 0);
        if ($confirmedAt > now()->subMinutes(self::IDENTITY_CONFIRMATION_MINUTES)->timestamp) {
            return null;
        }

        $user = $request->user();
        $request->validate([
            'password' => 'nullable|string',
            'code' => 'nullable|string|max:20',
            'recovery_code' => 'nullable|string|max:30',
        ]);

        if (! $request->filled('password')) {
            return response()->json([
                'message' => 'Please confirm your password.',
                'confirmation_required' => true,
                'two_factor_required' => $user->hasTwoFactorEnabled(),
            ], 403);
        }

        if (! Hash::check($request->input('password'), $user->password)) {
            return response()->json(['message' => 'Invalid password.', 'confirmation_required' => true,
                'two_factor_required' => $user->hasTwoFactorEnabled()], 403);
        }

        if ($user->hasTwoFactorEnabled()
            && ! app(\App\Services\TwoFactorAuth::class)->verifyCodeOrRecoveryCode($user, $request->input('code'), $request->input('recovery_code'))) {
            return response()->json(['message' => 'Enter the 6-digit code from your authenticator app.',
                'confirmation_required' => true, 'two_factor_required' => true], 403);
        }

        $request->session()->put('auth.identity_confirmed_at', now()->timestamp);

        return null;
    }

    /**
     * Reveal stream key after password (and 2FA) verification.
     * Keys are stored hashed, so "revealing" issues a fresh key and shows it once.
     */
    public function revealStreamKey(Request $request): JsonResponse
    {
        $user = Auth::user();

        if ($error = $this->confirmIdentity($request)) {
            return $error;
        }

        $channel = $user->channel;
        $plainKey = StreamKey::generateForChannel($channel);

        AuditLog::log('stream_key_revealed', 'channel', $channel->id, null, $user->id);

        return response()->json([
            'stream_key' => $plainKey,
            'masked_key' => $channel->streamKey()->first()?->masked_key,
            'message' => 'Copy your stream key now. It will not be shown again.',
        ]);
    }

    /**
     * Reset a leaked stream key: the old key stops working immediately, anyone streaming with it
     * is disconnected, and the owner gets a security email.
     */
    public function regenerateStreamKey(Request $request, MediaMtxService $mediaMtx): JsonResponse
    {
        $user = Auth::user();

        if ($error = $this->confirmIdentity($request)) {
            return $error;
        }

        $channel = $user->channel;
        $newKey = StreamKey::generateForChannel($channel);

        // Cut off whoever is publishing with the old key (it may be the leaked one)
        $kicked = $mediaMtx->kickChannelPublishers($channel->slug);

        AuditLog::log('stream_key_regenerated', 'channel', $channel->id, ['publishers_disconnected' => $kicked], $user->id);

        rescue(fn () => $user->notify(new \App\Notifications\StreamKeyWasReset($request->ip(), $kicked)));

        return response()->json([
            'stream_key' => $newKey,
            'masked_key' => $channel->streamKey()->first()?->masked_key,
            'publishers_disconnected' => $kicked,
            'message' => $kicked > 0
                ? "Stream key reset. {$kicked} active connection(s) using the old key were disconnected. Put the new key in OBS to go live again."
                : 'Stream key reset. The old key no longer works. Update your OBS settings.',
        ]);
    }

    /**
     * Recordings / Past Broadcasts (VOD) Manager
     */
    public function recordings(): Response
    {
        $user = Auth::user();
        $channel = $user->channel;

        $recordings = Recording::where('channel_id', $channel->id)
            ->with('stream')
            ->orderByDesc('id')
            ->paginate(10);

        return Inertia::render('Dashboard/Recordings', [
            'recordings' => $recordings,
            'channel' => $channel,
        ]);
    }

    /**
     * Toggle recording visibility or delete recording
     */
    public function updateRecording(Request $request, int $id): RedirectResponse
    {
        $user = Auth::user();
        $recording = Recording::where('id', $id)
            ->where('channel_id', $user->channel->id)
            ->firstOrFail();

        $validated = $request->validate([
            'visibility' => 'required|in:public,private',
            'title' => 'nullable|string|max:150',
        ]);

        $recording->update($validated);

        return back()->with('success', 'Recording updated.');
    }

    public function deleteRecording(int $id): RedirectResponse
    {
        $user = Auth::user();
        $recording = Recording::where('id', $id)
            ->where('channel_id', $user->channel->id)
            ->firstOrFail();

        $recording->delete();

        AuditLog::log('recording_deleted', 'recording', $id, null, $user->id);

        return back()->with('success', 'Recording deleted.');
    }

    /**
     * Followers List
     */
    public function followers(): Response
    {
        $user = Auth::user();
        $channel = $user->channel;

        $followers = $channel->followers()
            ->select('users.id', 'users.name', 'users.username', 'users.avatar_url', 'followers.created_at as followed_at')
            ->paginate(15);

        return Inertia::render('Dashboard/Followers', [
            'channel' => $channel,
            'followers' => $followers,
        ]);
    }

    /**
     * Chat Moderation Settings
     */
    public function chatSettings(): Response
    {
        $user = Auth::user();
        $channel = $user->channel;

        $bannedUsers = ChatBan::where('channel_id', $channel->id)
            ->with(['user', 'bannedBy'])
            ->latest()
            ->get();

        $moderators = $channel->moderators()
            ->select('users.id', 'users.name', 'users.username', 'users.avatar_url', 'chat_moderators.created_at as added_at')
            ->orderBy('users.username')
            ->get();

        return Inertia::render('Dashboard/ChatModeration', [
            'channel' => $channel,
            'bannedUsers' => $bannedUsers,
            'moderators' => $moderators,
        ]);
    }

    public function updateChatSettings(Request $request): RedirectResponse
    {
        $user = Auth::user();
        $channel = $user->channel;

        $validated = $request->validate([
            'chat_slow_mode' => 'required|integer|min:0|max:300',
            'chat_followers_only' => 'required|boolean',
            'chat_emotes_only' => 'required|boolean',
        ]);

        $channel->update($validated);

        return back()->with('success', 'Chat moderation settings saved.');
    }


    /**
     * My Streams: paginated history of all broadcasts of this channel
     */
    public function myStreams(Request $request): Response
    {
        $user = Auth::user();
        $channel = $user->channel;

        $streams = Stream::where('channel_id', $channel->id)
            ->with('category')
            ->orderByDesc('id')
            ->paginate(10)
            ->withQueryString();

        return Inertia::render('Dashboard/MyStreams', [
            'channel' => $channel,
            'streams' => $streams,
            'categories' => Category::where('is_visible', true)->orderBy('name')->get(),
        ]);
    }

    /**
     * Weekly schedule + upcoming scheduled broadcasts
     */
    public function schedule(): Response
    {
        $user = Auth::user();
        $channel = $user->channel;

        $schedules = \App\Models\ChannelSchedule::where('channel_id', $channel->id)
            ->with('category')
            ->orderByRaw("CASE day_of_week WHEN 'monday' THEN 1 WHEN 'tuesday' THEN 2 WHEN 'wednesday' THEN 3 WHEN 'thursday' THEN 4 WHEN 'friday' THEN 5 WHEN 'saturday' THEN 6 ELSE 7 END")
            ->orderBy('start_time')
            ->get();

        $categories = Category::where('is_visible', true)->orderBy('name')->get();

        $upcomingStreams = Stream::where('channel_id', $channel->id)
            ->where('is_scheduled', true)
            ->where('is_live', false)
            ->with('category')
            ->orderBy('scheduled_for', 'asc')
            ->get();

        return Inertia::render('Dashboard/Schedule', [
            'channel' => $channel,
            'schedules' => $schedules,
            'categories' => $categories,
            'upcomingStreams' => $upcomingStreams,
        ]);
    }

    /**
     * Add a weekly recurring schedule slot
     */
    public function storeSchedule(Request $request): RedirectResponse
    {
        $user = Auth::user();
        $channel = $user->channel;

        $validated = $request->validate([
            'day_of_week' => 'required|in:monday,tuesday,wednesday,thursday,friday,saturday,sunday',
            'start_time' => 'required|date_format:H:i',
            'end_time' => 'required|date_format:H:i',
            'title' => 'nullable|string|max:150',
            'category_id' => 'nullable|exists:categories,id',
            'is_active' => 'nullable|boolean',
        ]);

        \App\Models\ChannelSchedule::create([
            'channel_id' => $channel->id,
            'day_of_week' => $validated['day_of_week'],
            'start_time' => $validated['start_time'],
            'end_time' => $validated['end_time'],
            'title' => $validated['title'] ?? null,
            'category_id' => $validated['category_id'] ?? null,
            'is_active' => $validated['is_active'] ?? true,
        ]);

        return back()->with('success', 'Schedule slot added.');
    }

    /**
     * Remove a weekly schedule slot
     */
    public function deleteSchedule(int $id): RedirectResponse
    {
        $user = Auth::user();
        $channel = $user->channel;

        \App\Models\ChannelSchedule::where('channel_id', $channel->id)->findOrFail($id)->delete();

        return back()->with('success', 'Schedule slot removed.');
    }

    /**
     * Schedule a specific broadcast for later (YouTube-style premiere)
     */
    public function storeScheduledStream(Request $request): RedirectResponse
    {
        $user = Auth::user();
        $channel = $user->channel;

        $validated = $request->validate([
            'title' => 'required|string|max:150',
            'category_id' => 'nullable|exists:categories,id',
            'description' => 'nullable|string|max:1000',
            'language' => 'required|string|max:10',
            'tags' => 'nullable|array',
            'tags.*' => 'string|max:30',
            'thumbnail_url' => 'nullable|url|max:255',
            'visibility' => 'required|in:public,unlisted,private',
            'recording_enabled' => 'required|boolean',
            'scheduled_for' => 'required|date',
        ]);

        if ($channel->is_live) {
            return back()->withErrors([
                'title' => 'You cannot schedule a new stream while your channel is live. Please end your current broadcast first.',
            ])->with('error', 'You currently have an active live stream. You cannot schedule another stream until it ends.');
        }

        $existingScheduled = Stream::where('channel_id', $channel->id)
            ->where('is_scheduled', true)
            ->where('is_live', false)
            ->first();

        if ($existingScheduled) {
            return back()->withErrors([
                'title' => "You already have a scheduled stream ('{$existingScheduled->title}'). You cannot create another stream until it finishes or is cancelled.",
            ])->with('error', "You already have a scheduled stream ('{$existingScheduled->title}'). You cannot create another one until it finishes or is cancelled.");
        }

        $stream = Stream::create([
            'channel_id' => $channel->id,
            'unique_id' => Str::lower(Str::random(8)),
            'category_id' => $validated['category_id'] ?? null,
            'title' => $validated['title'],
            'description' => $validated['description'] ?? null,
            'language' => $validated['language'],
            'tags' => $validated['tags'] ?? ['Gaming'],
            'thumbnail_url' => $validated['thumbnail_url'] ?? null,
            'visibility' => $validated['visibility'],
            'recording_enabled' => $validated['recording_enabled'],
            'is_live' => false,
            'is_scheduled' => true,
            'scheduled_for' => $validated['scheduled_for'],
        ]);

        AuditLog::log('stream_scheduled', 'stream', $stream->id, [
            'scheduled_for' => $stream->scheduled_for,
        ], $user->id);

        // Queue worker auto-activation when scheduled_for date & time arrives
        if ($stream->scheduled_for) {
            \App\Jobs\GoLiveScheduledStreamJob::dispatch($stream->id)->delay($stream->scheduled_for);
        }

        return back()->with('success', 'Broadcast scheduled! Your shareable link is /stream/' . $stream->unique_id);
    }

    /**
     * Edit a scheduled (not yet live) stream: details and/or the scheduled time
     */
    public function updateScheduledStream(Request $request, int $id): RedirectResponse
    {
        $user = Auth::user();
        $channel = $user->channel;
        $stream = Stream::where('channel_id', $channel->id)
            ->where('is_scheduled', true)
            ->where('is_live', false)
            ->findOrFail($id);

        $validated = $request->validate([
            'title' => 'required|string|max:150',
            'category_id' => 'nullable|exists:categories,id',
            'description' => 'nullable|string|max:1000',
            'language' => 'required|string|max:10',
            'thumbnail_url' => 'nullable|url|max:255',
            'visibility' => 'required|in:public,unlisted,private',
            'recording_enabled' => 'required|boolean',
            'scheduled_for' => 'required|date',
        ]);

        $newTime = \Illuminate\Support\Carbon::parse($validated['scheduled_for']);
        $timeChanged = ! $stream->scheduled_for
            || $newTime->format('Y-m-d H:i') !== $stream->scheduled_for->format('Y-m-d H:i');

        // Only a *changed* time has to be in the future (so details of an overdue stream can still be fixed)
        if ($timeChanged && $newTime->isPast()) {
            return back()->withErrors(['scheduled_for' => 'Pick a date and time in the future.']);
        }

        $stream->update([
            'title' => $validated['title'],
            'description' => $validated['description'] ?? null,
            'category_id' => $validated['category_id'] ?? null,
            'language' => $validated['language'],
            'thumbnail_url' => $validated['thumbnail_url'] ?? null,
            'visibility' => $validated['visibility'],
            'recording_enabled' => $validated['recording_enabled'],
            'scheduled_for' => $timeChanged ? $newTime : $stream->scheduled_for,
        ]);

        AuditLog::log('scheduled_stream_updated', 'stream', $stream->id, [
            'scheduled_for' => $stream->scheduled_for,
            'time_changed' => $timeChanged,
        ], $user->id);

        // A new go-live job for the new time. An older job for the previous time re-checks
        // scheduled_for when it runs, so it can never start the stream early.
        if ($timeChanged && $stream->scheduled_for) {
            \App\Jobs\GoLiveScheduledStreamJob::dispatch($stream->id)->delay($stream->scheduled_for);
        }

        return back()->with('success', 'Scheduled stream updated.');
    }

    /**
     * Start a scheduled stream (go live on this stream)
     */
    public function startScheduledStream(int $id): RedirectResponse
    {
        $user = Auth::user();
        $channel = $user->channel;
        $stream = Stream::where('channel_id', $channel->id)->findOrFail($id);

        // Finalize other live streams
        Stream::where('channel_id', $channel->id)
            ->where('is_live', true)
            ->where('id', '!=', $stream->id)
            ->update(['is_live' => false, 'ended_at' => now(), 'current_viewers' => 0]);

        $stream->update([
            'is_live' => true,
            'is_scheduled' => false,
            'started_at' => now(),
            'current_viewers' => 1,
        ]);

        $channel->update([
            'is_live' => true,
            'title' => $stream->title,
            'current_stream_id' => $stream->id,
        ]);

        AuditLog::log('scheduled_stream_started', 'stream', $stream->id, [], $user->id);

        return redirect()->route('stream.watch.code', ['code' => $stream->unique_id])
            ->with('success', 'Your scheduled stream is now LIVE!');
    }

    /**
     * Delete / Cancel a scheduled stream
     */
    public function destroyScheduledStream(int $id): RedirectResponse
    {
        $user = Auth::user();
        $channel = $user->channel;
        $stream = Stream::where('channel_id', $channel->id)->where('is_scheduled', true)->findOrFail($id);

        $stream->delete();

        return back()->with('success', 'Scheduled stream cancelled and removed.');
    }

    /**
     * Real-time MediaMTX Streaming Server Connectivity Check
     */
    public static function checkMediaMtxStatus(): array
    {
        $host = config('services.mediamtx.api_host', '127.0.0.1');
        $port = (int) config('services.mediamtx.api_port', 9997);
        $rtmpPort = (int) config('services.mediamtx.rtmp_port', 1935);

        $connected = false;
        $latency = 0;

        $start = microtime(true);
        $fp = @fsockopen($host, $rtmpPort, $errno, $errstr, 0.5);
        if ($fp) {
            $connected = true;
            $latency = round((microtime(true) - $start) * 1000);
            fclose($fp);
        } else {
            $fp2 = @fsockopen($host, $port, $errno, $errstr, 0.5);
            if ($fp2) {
                $connected = true;
                $latency = round((microtime(true) - $start) * 1000);
                fclose($fp2);
            }
        }

        return [
            'connected' => $connected,
            'latency_ms' => $latency,
            'host' => $host,
            'rtmp_port' => $rtmpPort,
            'api_port' => $port,
            'checked_at' => now()->toIso8601String(),
        ];
    }
}
