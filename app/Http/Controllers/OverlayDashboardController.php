<?php

namespace App\Http\Controllers;

use App\Services\OverlayAlerts;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/** Streamer dashboard: the OBS overlay links and the follower goal. */
class OverlayDashboardController extends Controller
{
    public function index(Request $request): Response
    {
        $channel = $request->user()->channel ?? abort(404, 'Set up your channel first.');
        $token = $channel->ensureOverlayToken();

        return Inertia::render('Dashboard/Overlays', [
            'urls' => [
                'alerts' => route('overlay.show', ['token' => $token]),
                'goal' => route('overlay.goal', ['token' => $token]),
                'chat' => route('overlay.chat', ['token' => $token]),
            ],
            'goal' => [
                'title' => $channel->follower_goal_title,
                'target' => $channel->follower_goal_target,
                'current' => (int) $channel->followers_count,
            ],
            'embedUrl' => route('stream.embed', ['username' => $channel->slug]),
        ]);
    }

    public function updateGoal(Request $request): RedirectResponse
    {
        $channel = $request->user()->channel ?? abort(404, 'Set up your channel first.');

        $data = $request->validate([
            'title' => 'nullable|string|max:80',
            'target' => 'nullable|integer|min:1|max:100000000',
        ]);

        $channel->update([
            'follower_goal_title' => trim((string) ($data['title'] ?? '')) ?: null,
            'follower_goal_target' => $data['target'] ?? null,
        ]);
        OverlayAlerts::goalChanged($channel);

        return back()->with('success', $channel->follower_goal_target ? 'Follower goal saved.' : 'Follower goal turned off.');
    }
}
