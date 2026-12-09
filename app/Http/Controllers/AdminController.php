<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\Category;
use App\Models\Channel;
use App\Models\PlatformSetting;
use App\Models\Recording;
use App\Models\Report;
use App\Models\Stream;
use App\Models\User;
use App\Services\MediaMtxService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class AdminController extends Controller
{
    /**
     * Admin Dashboard Overview
     */
    public function dashboard(): Response
    {
        $totalUsers = User::count();
        $totalStreamers = Channel::count();
        $liveChannelsCount = Channel::where('is_live', true)->count();
        $currentViewersCount = Stream::where('is_live', true)->sum('current_viewers');
        $totalRecordings = Recording::count();
        $totalStorageBytes = Recording::sum('file_size_bytes');
        $totalCategories = Category::count();
        $pendingReports = Report::where('status', 'pending')->count();

        // Recent users
        $recentUsers = User::latest()->limit(5)->get();

        // Active live streams
        $activeStreams = Stream::where('is_live', true)
            ->with(['channel.user', 'category'])
            ->orderByDesc('current_viewers')
            ->limit(5)
            ->get();

        return Inertia::render('Admin/Dashboard', [
            'metrics' => [
                'totalUsers' => $totalUsers,
                'totalStreamers' => $totalStreamers,
                'liveChannels' => $liveChannelsCount,
                'currentViewers' => $currentViewersCount,
                'totalRecordings' => $totalRecordings,
                'totalStorageBytes' => $totalStorageBytes,
                'formattedStorage' => $this->formatBytes($totalStorageBytes),
                'totalCategories' => $totalCategories,
                'pendingReports' => $pendingReports,
            ],
            'recentUsers' => $recentUsers,
            'activeStreams' => $activeStreams,
        ]);
    }

    /**
     * User Management
     */
    public function users(Request $request): Response
    {
        $search = $request->query('q');
        $role = $request->query('role');
        $status = $request->query('status');

        $query = User::with('channel')->latest();

        if ($search) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('username', 'like', "%{$search}%")
                  ->orWhere('email', 'like', "%{$search}%");
            });
        }

        if ($role) {
            $query->where('role', $role);
        }

        if ($status === 'banned') {
            $query->where('is_banned', true);
        } elseif ($status === 'suspended') {
            $query->where('is_suspended', true);
        }

        $users = $query->paginate(15)->withQueryString();

        return Inertia::render('Admin/Users', [
            'users' => $users,
            'filters' => [
                'q' => $search,
                'role' => $role,
                'status' => $status,
            ],
        ]);
    }

    public function updateUser(Request $request, int $id): RedirectResponse
    {
        $user = User::findOrFail($id);

        $validated = $request->validate([
            'role' => 'required|in:super_admin,admin,moderator,streamer,viewer',
            'is_suspended' => 'required|boolean',
            'is_banned' => 'required|boolean',
        ]);

        $user->update([
            'role' => $validated['role'],
            'is_suspended' => $validated['is_suspended'],
            'is_banned' => $validated['is_banned'],
            'banned_at' => $validated['is_banned'] ? now() : null,
        ]);

        AuditLog::log('admin_updated_user', 'user', $user->id, $validated);

        return back()->with('success', "User @{$user->username} updated successfully.");
    }

    public function toggleSuspendUser(int $id): RedirectResponse
    {
        $admin = Auth::user();
        if ($admin->id === $id) {
            return back()->with('error', 'You cannot suspend your own admin account.');
        }

        $user = User::findOrFail($id);
        $newStatus = ! $user->is_suspended;
        $user->update(['is_suspended' => $newStatus]);

        AuditLog::log('admin_suspended_user', 'user', $user->id, ['is_suspended' => $newStatus]);

        $actionText = $newStatus ? 'suspended' : 'unsuspended';
        return back()->with('success', "User @{$user->username} has been {$actionText}.");
    }

    public function deleteUser(int $id): RedirectResponse
    {
        $admin = Auth::user();
        if ($admin->id === $id) {
            return back()->with('error', 'You cannot delete your own admin account.');
        }

        $user = User::findOrFail($id);
        $username = $user->username;

        if ($user->channel) {
            $user->channel->delete();
        }
        $user->forceDelete();

        AuditLog::log('admin_deleted_user', 'user', $id, ['deleted_username' => $username]);

        return back()->with('success', "User @{$username} and their channel have been deleted.");
    }

    /**
     * Stream Management
     */
    public function streams(): Response
    {
        $streams = Stream::with(['channel.user', 'category'])
            ->orderByDesc('is_live')
            ->orderByDesc('current_viewers')
            ->paginate(15);

        return Inertia::render('Admin/Streams', [
            'streams' => $streams,
        ]);
    }

    public function stopStream(int $id): RedirectResponse
    {
        $stream = Stream::with('channel')->findOrFail($id);
        $stream->update([
            'is_live' => false,
            'ended_at' => now(),
            'current_viewers' => 0,
        ]);

        if ($stream->channel) {
            $stream->channel->update(['is_live' => false]);
        }

        AuditLog::log('admin_stopped_stream', 'stream', $stream->id);

        return back()->with('success', 'Stream stopped by administrator.');
    }

    /**
     * Categories Management
     */
    public function categories(): Response
    {
        $categories = Category::withCount('streams')
            ->orderBy('name')
            ->paginate(20);

        return Inertia::render('Admin/Categories', [
            'categories' => $categories,
        ]);
    }

    public function storeCategory(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:100',
            'slug' => 'nullable|string|max:100|unique:categories,slug',
            'description' => 'nullable|string|max:500',
            'thumbnail_url' => 'nullable|url|max:255',
            'is_featured' => 'required|boolean',
            'is_visible' => 'required|boolean',
        ]);

        $slug = ! empty($validated['slug']) ? Str::slug($validated['slug']) : Str::slug($validated['name']);

        Category::create([
            'name' => $validated['name'],
            'slug' => $slug,
            'description' => $validated['description'] ?? null,
            'thumbnail_url' => $validated['thumbnail_url'] ?? null,
            'is_featured' => $validated['is_featured'],
            'is_visible' => $validated['is_visible'],
        ]);

        return back()->with('success', 'Category created successfully.');
    }

    public function updateCategory(Request $request, int $id): RedirectResponse
    {
        $category = Category::findOrFail($id);

        $validated = $request->validate([
            'name' => 'required|string|max:100',
            'description' => 'nullable|string|max:500',
            'thumbnail_url' => 'nullable|url|max:255',
            'is_featured' => 'required|boolean',
            'is_visible' => 'required|boolean',
        ]);

        $category->update($validated);

        return back()->with('success', 'Category updated successfully.');
    }

    public function deleteCategory(int $id): RedirectResponse
    {
        $category = Category::findOrFail($id);
        $category->delete();

        return back()->with('success', 'Category deleted.');
    }

    /**
     * Recordings (VOD) Management
     */
    public function recordings(): Response
    {
        $recordings = Recording::with(['channel.user', 'stream'])
            ->orderByDesc('id')
            ->paginate(15);

        $totalStorageBytes = Recording::sum('file_size_bytes');

        return Inertia::render('Admin/Recordings', [
            'recordings' => $recordings,
            'totalStorage' => $this->formatBytes($totalStorageBytes),
        ]);
    }

    public function deleteRecording(int $id): RedirectResponse
    {
        $recording = Recording::findOrFail($id);
        $recording->delete();

        AuditLog::log('admin_deleted_recording', 'recording', $id);

        return back()->with('success', 'Recording deleted by administrator.');
    }

    /**
     * Reports and Moderation
     */
    public function reports(): Response
    {
        $reports = Report::with(['reporter', 'reportedUser', 'reportedChannel', 'reportedStream'])
            ->orderByDesc('id')
            ->paginate(15);

        return Inertia::render('Admin/Reports', [
            'reports' => $reports,
        ]);
    }

    public function updateReport(Request $request, int $id): RedirectResponse
    {
        $report = Report::findOrFail($id);

        $validated = $request->validate([
            'status' => 'required|in:pending,reviewed,dismissed,action_taken',
            'action_notes' => 'nullable|string|max:500',
        ]);

        $report->update([
            'status' => $validated['status'],
            'action_notes' => $validated['action_notes'] ?? null,
            'reviewed_by_user_id' => Auth::id(),
        ]);

        return back()->with('success', 'Report status updated.');
    }

    /**
     * Platform Settings
     */
    public function settings(): Response
    {
        $settings = PlatformSetting::all()->pluck('value', 'key')->toArray();

        return Inertia::render('Admin/Settings', [
            'settings' => $settings,
        ]);
    }

    public function updateSettings(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'site_name' => 'required|string|max:50',
            'registration_enabled' => 'required|boolean',
            'max_concurrent_streams' => 'required|integer|min:1',
            'max_recording_duration' => 'required|integer|min:10',
            'default_recording_policy' => 'required|string',
            'max_upload_size_mb' => 'required|integer|min:1',
            'maintenance_mode' => 'required|boolean',
            'require_admin_two_factor' => 'nullable|boolean',
        ]);

        // Requiring 2FA for admins: the admin turning it on must have it, or they'd lock themselves out
        $requireTwoFactor = $request->boolean('require_admin_two_factor');
        unset($validated['require_admin_two_factor']);
        if ($requireTwoFactor && ! $request->user()->hasTwoFactorEnabled()) {
            return back()->with('error', 'Turn on two-factor login for your own account (Profile → Security) before requiring it for all admins.');
        }
        PlatformSetting::set('require_admin_two_factor', $requireTwoFactor, 'boolean');

        foreach ($validated as $key => $value) {
            $type = is_bool($value) ? 'boolean' : (is_numeric($value) ? 'integer' : 'string');
            PlatformSetting::set($key, $value, $type);
        }

        AuditLog::log('admin_updated_settings', 'platform_settings');

        return back()->with('success', 'Platform settings saved successfully.');
    }

    /**
     * Infrastructure Monitoring
     */
    public function infrastructure(MediaMtxService $mediaMtxService): Response
    {
        $host = config('services.mediamtx.host', '127.0.0.1');
        $rtmpPort = (int) config('services.mediamtx.rtmp_port', 1935);
        $controlUrl = config('services.mediamtx.control_url', 'http://127.0.0.1:9997');
        $hlsBaseUrl = config('services.mediamtx.hls_base_url', 'https://stream.example.com');
        $mediaMtxConnected = false;
        $latencyMs = 0;

        // 1. Try Control API first if configured and accessible
        try {
            $start = microtime(true);
            $req = Http::timeout(1.5);
            $user = config('services.mediamtx.control_user');
            $password = config('services.mediamtx.control_password');
            if ($user && $password) {
                $req = $req->withBasicAuth($user, $password);
            }
            $response = $req->get("{$controlUrl}/v3/config/global/get");
            if ($response->successful()) {
                $mediaMtxConnected = true;
                $latencyMs = round((microtime(true) - $start) * 1000);
            }
        } catch (\Exception $e) {
            $mediaMtxConnected = false;
        }

        // 2. Resilient check: Ping RTMP Ingest port (1935) directly
        if (! $mediaMtxConnected && $host && $host !== 'stream.example.com') {
            $start = microtime(true);
            $fp = @fsockopen($host, $rtmpPort, $errno, $errstr, 1.5);
            if ($fp) {
                $mediaMtxConnected = true;
                $latencyMs = round((microtime(true) - $start) * 1000);
                fclose($fp);
            }
        }

        // 3. Fallback: Ping HLS Web playback endpoint
        if (! $mediaMtxConnected && $hlsBaseUrl && $hlsBaseUrl !== 'https://stream.example.com') {
            try {
                $start = microtime(true);
                $response = Http::timeout(1.5)->get($hlsBaseUrl);
                if ($response->status() < 500) {
                    $mediaMtxConnected = true;
                    $latencyMs = round((microtime(true) - $start) * 1000);
                }
            } catch (\Exception $e) {
                // not reachable
            }
        }

        $activeStreamsCount = Stream::where('is_live', true)->count();
        $recentAuthFailures = AuditLog::where('action', 'mediamtx_auth_failed')
            ->where('created_at', '>=', now()->subHours(24))
            ->count();

        $metrics = $mediaMtxService->getMetrics();
        $paths = $mediaMtxService->getPaths();
        $rtmpSessions = $mediaMtxService->getRtmpSessions();
        $hlsMuxers = $mediaMtxService->getHlsMuxers();
        $globalConfig = $mediaMtxService->getGlobalConfig();

        return Inertia::render('Admin/Infrastructure', [
            'status' => [
                'appServer' => [
                    'name' => 'VPS 1 (Application Server)',
                    'status' => 'operational',
                    'phpVersion' => PHP_VERSION,
                    'laravelVersion' => app()->version(),
                    'dbDriver' => config('database.default'),
                ],
                'streamingServer' => [
                    'name' => 'VPS 2 (Streaming Server)',
                    'host' => config('services.mediamtx.host', 'stream.example.com'),
                    'rtmpPort' => config('services.mediamtx.rtmp_port', 1935),
                    'hlsBaseUrl' => config('services.mediamtx.hls_base_url', 'https://stream.example.com'),
                    'controlUrl' => $controlUrl,
                    'connected' => $mediaMtxConnected,
                    'latencyMs' => $latencyMs,
                ],
                'storage' => [
                    'disk' => config('services.mediamtx.recording_disk', 'local'),
                    'path' => config('services.mediamtx.recording_path', '/var/lib/mediamtx/recordings'),
                    'usedBytes' => Recording::sum('file_size_bytes'),
                    'formattedUsed' => $this->formatBytes(Recording::sum('file_size_bytes')),
                    'quotaBytes' => 100 * 1024 * 1024 * 1024, // 100 GB
                    'formattedQuota' => '100 GB',
                ],
                'activeStreams' => $activeStreamsCount,
                'recentAuthFailures' => $recentAuthFailures,
            ],
            'mediamtx' => [
                'metrics' => $metrics,
                'paths' => $paths,
                'rtmpSessions' => $rtmpSessions,
                'hlsMuxers' => $hlsMuxers,
                'globalConfig' => $globalConfig,
            ],
        ]);
    }

    /**
     * Real-time MediaMTX Metrics JSON endpoint for live polling
     */
    public function mediamtxMetrics(MediaMtxService $mediaMtxService): JsonResponse
    {
        return response()->json([
            'success' => true,
            'metrics' => $mediaMtxService->getMetrics(),
            'paths' => $mediaMtxService->getPaths(),
            'rtmpSessions' => $mediaMtxService->getRtmpSessions(),
            'hlsMuxers' => $mediaMtxService->getHlsMuxers(),
        ]);
    }

    /**
     * Stop / Kick a stream path via MediaMTX API
     */
    public function mediamtxKick(Request $request, MediaMtxService $mediaMtxService): JsonResponse
    {
        $request->validate(['path' => 'required|string']);
        $success = $mediaMtxService->kickStream($request->input('path'));

        return response()->json([
            'success' => $success,
            'message' => $success ? 'Stream path kicked successfully.' : 'Unable to kick stream path.',
        ]);
    }

    protected function formatBytes(int $bytes): string
    {
        if ($bytes >= 1073741824) {
            return number_format($bytes / 1073741824, 2) . ' GB';
        }
        if ($bytes >= 1048576) {
            return number_format($bytes / 1048576, 2) . ' MB';
        }
        return number_format($bytes / 1024, 2) . ' KB';
    }
}
