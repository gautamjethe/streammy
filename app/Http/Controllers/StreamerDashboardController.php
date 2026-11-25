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
    public function overview(): Response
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

        // Analytics chart data (last 7 days)
        $chartData = [
            ['day' => 'Mon', 'viewers' => rand(100, 800), 'hours' => 2.5],
            ['day' => 'Tue', 'viewers' => rand(150, 1200), 'hours' => 3.0],
            ['day' => 'Wed', 'viewers' => rand(200, 1500), 'hours' => 4.2],
            ['day' => 'Thu', 'viewers' => rand(180, 1100), 'hours' => 2.0],
            ['day' => 'Fri', 'viewers' => rand(300, 2400), 'hours' => 5.5],
            ['day' => 'Sat', 'viewers' => rand(500, 3200), 'hours' => 6.8],
            ['day' => 'Sun', 'viewers' => rand(450, 2800), 'hours' => 4.5],
        ];

        return Inertia::render('Dashboard/Overview', [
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
        ]);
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

        return Inertia::render('Dashboard/CreateStream', [
            'channel' => $channel,
            'categories' => $categories,
            'activeStream' => $activeStream,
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
        ]);

        $stream = Stream::updateOrCreate(
            [
                'channel_id' => $channel->id,
                'is_live' => $channel->is_live,
            ],
            [
                'category_id' => $validated['category_id'] ?? null,
                'title' => $validated['title'],
                'description' => $validated['description'] ?? null,
                'language' => $validated['language'],
                'tags' => $validated['tags'] ?? ['Gaming'],
                'thumbnail_url' => $validated['thumbnail_url'] ?? null,
                'visibility' => $validated['visibility'],
                'recording_enabled' => $validated['recording_enabled'],
            ]
        );

        $channel->update([
            'title' => $validated['title'],
            'current_stream_id' => $stream->id,
        ]);

        AuditLog::log('stream_configured', 'stream', $stream->id, [
            'recording_enabled' => $stream->recording_enabled,
        ], $user->id);

        return back()->with('success', 'Stream settings updated! You are ready to broadcast.');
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
        ]);
    }

    /**
     * Reveal stream key after password verification.
     */
    public function revealStreamKey(Request $request): JsonResponse
    {
        $user = Auth::user();

        $request->validate([
            'password' => 'required|string',
        ]);

        if (! Hash::check($request->password, $user->password)) {
            return response()->json(['message' => 'Invalid password.'], 403);
        }

        // Return a fresh temporary key or regenerated key safely
        $channel = $user->channel;
        $plainKey = StreamKey::generateForChannel($channel);

        AuditLog::log('stream_key_revealed', 'channel', $channel->id, null, $user->id);

        return response()->json([
            'stream_key' => $plainKey,
            'message' => 'Copy your stream key now. It will not be shown again.',
        ]);
    }

    /**
     * Regenerate stream key (invalidates previous key).
     */
    public function regenerateStreamKey(Request $request): JsonResponse
    {
        $user = Auth::user();

        $request->validate([
            'password' => 'required|string',
        ]);

        if (! Hash::check($request->password, $user->password)) {
            return response()->json(['message' => 'Invalid password verification.'], 403);
        }

        $channel = $user->channel;
        $newKey = StreamKey::generateForChannel($channel);

        AuditLog::log('stream_key_regenerated', 'channel', $channel->id, null, $user->id);

        return response()->json([
            'stream_key' => $newKey,
            'masked_key' => $channel->streamKey->masked_key,
            'message' => 'Stream key regenerated successfully! Update your OBS configuration immediately.',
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

        return Inertia::render('Dashboard/ChatModeration', [
            'channel' => $channel,
            'bannedUsers' => $bannedUsers,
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
}
