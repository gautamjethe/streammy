<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\ChannelReward;
use App\Models\RewardRedemption;
use App\Notifications\RewardRedeemedNotification;
use App\Services\ChannelPoints;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

/** Streamer dashboard: channel points settings, rewards, the redemption queue and the OBS overlay link. */
class ChannelPointsDashboardController extends Controller
{
    public function index(Request $request): Response
    {
        $channel = $request->user()->channel ?? abort(404, 'Set up your channel first.');

        // New channels start with the built-in "highlight my message" reward
        if ($channel->rewards()->doesntExist()) {
            $channel->rewards()->create([
                'title' => 'Highlight my message',
                'description' => 'Your chat message stands out in a colored box.',
                'cost' => 200,
                'type' => ChannelReward::TYPE_HIGHLIGHT,
                'requires_input' => true,
                'input_prompt' => 'Your message',
            ]);
        }

        return Inertia::render('Dashboard/ChannelPoints', [
            'channel' => $channel->only(['id', 'name', 'slug', 'points_enabled', 'points_name', 'points_per_interval']),
            'rewards' => $channel->rewards()->withCount(['redemptions as pending_count' => fn ($q) => $q->where('status', 'pending')])
                ->orderBy('cost')->get(),
            'pendingRedemptions' => RewardRedemption::where('channel_id', $channel->id)->where('status', 'pending')
                ->with('user:id,name,username,avatar_url')->oldest()->limit(100)->get(),
            'recentRedemptions' => RewardRedemption::where('channel_id', $channel->id)->where('status', '!=', 'pending')
                ->with('user:id,name,username,avatar_url')->latest('resolved_at')->limit(20)->get(),
            'watchIntervalMinutes' => intdiv(ChannelPoints::WATCH_INTERVAL_SECONDS, 60),
        ]);
    }

    public function updateSettings(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'points_enabled' => 'required|boolean',
            'points_name' => 'required|string|min:2|max:30',
            'points_per_interval' => 'required|integer|min:1|max:1000',
        ]);

        $request->user()->channel->update($validated);

        return back()->with('success', 'Channel points settings saved.');
    }

    public function storeReward(Request $request): RedirectResponse
    {
        $request->user()->channel->rewards()->create($this->validateReward($request) + ['type' => ChannelReward::TYPE_CUSTOM]);

        return back()->with('success', 'Reward created.');
    }

    public function updateReward(Request $request, int $id): RedirectResponse
    {
        $reward = $request->user()->channel->rewards()->findOrFail($id);
        $data = $this->validateReward($request);

        // The highlight reward always needs the message text
        if ($reward->type === ChannelReward::TYPE_HIGHLIGHT) {
            $data['requires_input'] = true;
        }

        $reward->update($data);

        return back()->with('success', 'Reward updated.');
    }

    public function destroyReward(Request $request, int $id): RedirectResponse
    {
        $request->user()->channel->rewards()->findOrFail($id)->delete();

        return back()->with('success', 'Reward deleted. Pending redemptions stay in your queue.');
    }

    /** Mark a redemption done (e.g. the song was played). */
    public function fulfil(Request $request, int $id): RedirectResponse
    {
        $updated = RewardRedemption::where('channel_id', $request->user()->channel->id)->whereKey($id)
            ->where('status', 'pending')->update(['status' => 'fulfilled', 'resolved_at' => now(), 'updated_at' => now()]);

        if ($updated) {
            $this->notifyViewer($id, 'fulfilled');
        }

        return back()->with($updated ? 'success' : 'error', $updated ? 'Marked as done.' : 'That redemption was already handled.');
    }

    /** Reject a redemption and give the viewer their points back. */
    public function reject(Request $request, int $id): RedirectResponse
    {
        $channel = $request->user()->channel ?? abort(404, 'Set up your channel first.');

        $refunded = DB::transaction(function () use ($channel, $id) {
            $redemption = RewardRedemption::where('channel_id', $channel->id)->whereKey($id)->lockForUpdate()->first();
            if (! $redemption || $redemption->status !== 'pending') {
                return false;
            }

            $redemption->update(['status' => 'rejected', 'resolved_at' => now()]);
            ChannelPoints::credit($channel->id, $redemption->user_id, $redemption->cost, 'redemption_refund', 'Refund: '.$redemption->reward_title, $redemption);

            return true;
        });

        if ($refunded) {
            $this->notifyViewer($id, 'rejected');
        }

        return back()->with($refunded ? 'success' : 'error', $refunded ? 'Rejected. The viewer got their points back.' : 'That redemption was already handled.');
    }

    private function notifyViewer(int $redemptionId, string $event): void
    {
        $redemption = RewardRedemption::with('user')->find($redemptionId);
        if ($redemption?->user) {
            rescue(fn () => $redemption->user->notify(new RewardRedeemedNotification($redemption, $event)), report: true);
        }
    }

    /** New overlay URL (use it if the old one was shown on stream or shared). */
    public function resetOverlayToken(Request $request): RedirectResponse
    {
        $channel = $request->user()->channel ?? abort(404, 'Set up your channel first.');
        $channel->forceFill(['overlay_token' => Str::random(32)])->save();

        AuditLog::log('overlay_url_reset', 'channel', $channel->id, null, $request->user()->id);

        return back()->with('success', 'New overlay URL created. Update the browser source in OBS.');
    }

    /** @return array<string, mixed> */
    private function validateReward(Request $request): array
    {
        $data = $request->validate([
            'title' => 'required|string|max:60',
            'description' => 'nullable|string|max:200',
            'cost' => 'required|integer|min:1|max:10000000',
            'requires_input' => 'required|boolean',
            'input_prompt' => 'nullable|string|max:100',
            'cooldown_seconds' => 'required|integer|min:0|max:86400',
            'is_enabled' => 'required|boolean',
            'color' => ['required', 'regex:/^#[0-9A-Fa-f]{6}$/'],
        ]);

        $data['title'] = strip_tags($data['title']);
        $data['description'] = isset($data['description']) ? strip_tags($data['description']) : null;

        return $data;
    }
}
