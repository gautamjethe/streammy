<?php

namespace App\Http\Controllers;

use App\Models\AdEvent;
use App\Models\AuditLog;
use App\Services\AdSettings;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class AdminAdsController extends Controller
{
    private const RANGES = [7, 30, 90];

    public function index(Request $request): Response
    {
        $days = (int) $request->query('range', 30);
        if (! in_array($days, self::RANGES, true)) {
            $days = 30;
        }

        return Inertia::render('Admin/Ads', [
            'settings' => AdSettings::all(),
            'analytics' => $this->analytics($days),
            'range' => $days,
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        $needsPreroll = fn () => $request->boolean('enabled') && $request->boolean('preroll_enabled')
            && trim((string) $request->input('preroll_vast_url')) === '';

        $data = $request->validate([
            'enabled' => ['required', 'boolean'],

            'preroll_enabled' => ['required', 'boolean'],
            'preroll_vast_url' => ['nullable', 'url:https', 'max:2000', Rule::requiredIf($needsPreroll)],
            'preroll_cooldown_minutes' => ['required', 'integer', 'between:0,1440'],

            'midroll_enabled' => ['required', 'boolean'],
            'midroll_vast_url' => [
                'nullable', 'url:https', 'max:2000',
                Rule::requiredIf(fn () => $request->boolean('enabled') && $request->boolean('midroll_enabled')
                    && trim((string) $request->input('midroll_vast_url')) === ''
                    && trim((string) $request->input('preroll_vast_url')) === ''),
            ],
            'midroll_interval_minutes' => ['required', 'integer', 'between:2,180'],
            'midroll_max_per_view' => ['required', 'integer', 'between:1,20'],

            'max_ad_duration' => ['required', 'integer', 'between:5,180'],
            'load_timeout' => ['required', 'integer', 'between:3,30'],
            'skip_mode' => ['required', Rule::in(AdSettings::SKIP_MODES)],
            'skip_after' => ['required', 'integer', 'between:0,60'],
        ], [
            'preroll_vast_url.required' => 'Enter a VAST URL for the pre-roll, or turn pre-roll off.',
            'midroll_vast_url.required' => 'Enter a VAST URL for the mid-roll (or a pre-roll URL to reuse), or turn mid-roll off.',
            '*.url' => 'The VAST URL must be a full https:// address (browsers block plain http ads on an https site).',
        ]);

        $data['preroll_vast_url'] = trim((string) ($data['preroll_vast_url'] ?? ''));
        $data['midroll_vast_url'] = trim((string) ($data['midroll_vast_url'] ?? ''));

        AdSettings::save($data);

        // The VAST URLs may carry account tokens, so keep them out of the audit trail.
        AuditLog::log('admin_updated_ad_settings', 'platform_settings', null, [
            'enabled' => $data['enabled'],
            'preroll_enabled' => $data['preroll_enabled'],
            'midroll_enabled' => $data['midroll_enabled'],
        ]);

        return back()->with('success', 'Advertising settings saved.');
    }

    /**
     * Impressions, completion and error figures for the last $days days.
     */
    private function analytics(int $days): array
    {
        $since = now()->subDays($days)->startOfDay();

        $counts = AdEvent::where('created_at', '>=', $since)
            ->select('placement', 'event', DB::raw('COUNT(*) as total'))
            ->groupBy('placement', 'event')
            ->get();

        $blank = array_fill_keys(AdEvent::EVENTS, 0);
        $byPlacement = ['preroll' => $blank, 'midroll' => $blank];
        foreach ($counts as $row) {
            $byPlacement[$row->placement][$row->event] = (int) $row->total;
        }

        $totals = $blank;
        foreach ($byPlacement as $events) {
            foreach ($events as $event => $n) {
                $totals[$event] += $n;
            }
        }

        $daily = AdEvent::where('created_at', '>=', $since)
            ->whereIn('event', ['request', 'impression', 'complete', 'error'])
            ->select(DB::raw('DATE(created_at) as day'), 'event', DB::raw('COUNT(*) as total'))
            ->groupBy('day', 'event')
            ->orderBy('day')
            ->get()
            ->groupBy('day')
            ->map(fn ($rows, $day) => [
                'day' => $day,
                'requests' => (int) ($rows->firstWhere('event', 'request')->total ?? 0),
                'impressions' => (int) ($rows->firstWhere('event', 'impression')->total ?? 0),
                'completes' => (int) ($rows->firstWhere('event', 'complete')->total ?? 0),
                'errors' => (int) ($rows->firstWhere('event', 'error')->total ?? 0),
            ])
            ->values();

        $errors = AdEvent::where('created_at', '>=', $since)
            ->where('event', 'error')
            ->select('error_code', DB::raw('COUNT(*) as total'), DB::raw('MAX(message) as sample'))
            ->groupBy('error_code')
            ->orderByDesc('total')
            ->limit(10)
            ->get()
            ->map(fn ($row) => [
                'code' => $row->error_code,
                'total' => (int) $row->total,
                'sample' => $row->sample,
            ]);

        $topStreams = AdEvent::where('ad_events.created_at', '>=', $since)
            ->where('ad_events.event', 'impression')
            ->whereNotNull('ad_events.stream_id')
            ->join('streams', 'streams.id', '=', 'ad_events.stream_id')
            ->select('streams.id', 'streams.title', DB::raw('COUNT(*) as impressions'))
            ->groupBy('streams.id', 'streams.title')
            ->orderByDesc('impressions')
            ->limit(5)
            ->get();

        $impressions = $totals['impression'];

        return [
            'totals' => $totals,
            'byPlacement' => $byPlacement,
            'rates' => [
                // share of ad requests that actually produced an ad on screen
                'fill' => $totals['request'] > 0 ? round($impressions / $totals['request'] * 100, 1) : null,
                'completion' => $impressions > 0 ? round($totals['complete'] / $impressions * 100, 1) : null,
                'skip' => $impressions > 0 ? round($totals['skip'] / $impressions * 100, 1) : null,
                'ctr' => $impressions > 0 ? round($totals['click'] / $impressions * 100, 2) : null,
                'error' => $totals['request'] > 0 ? round($totals['error'] / $totals['request'] * 100, 1) : null,
            ],
            'daily' => $daily,
            'errors' => $errors,
            'topStreams' => $topStreams,
        ];
    }
}
