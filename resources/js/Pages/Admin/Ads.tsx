import React, { useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import AdminLayout from '@/Components/AdminLayout';
import { Megaphone, Save, BarChart3, SlidersHorizontal, TriangleAlert } from 'lucide-react';

interface AdSettingsData {
    enabled: boolean;
    preroll_enabled: boolean;
    preroll_vast_url: string;
    preroll_cooldown_minutes: number;
    midroll_enabled: boolean;
    midroll_vast_url: string;
    midroll_interval_minutes: number;
    midroll_max_per_view: number;
    max_ad_duration: number;
    load_timeout: number;
    skip_mode: 'never' | 'provider' | 'always';
    skip_after: number;
}

type EventCounts = Record<
    'request' | 'impression' | 'first_quartile' | 'midpoint' | 'third_quartile' | 'complete' | 'skip' | 'click' | 'error',
    number
>;

interface Analytics {
    totals: EventCounts;
    byPlacement: { preroll: EventCounts; midroll: EventCounts };
    rates: {
        fill: number | null;
        completion: number | null;
        skip: number | null;
        ctr: number | null;
        error: number | null;
    };
    daily: { day: string; requests: number; impressions: number; completes: number; errors: number }[];
    errors: { code: number | null; total: number; sample: string | null }[];
    topStreams: { id: number; title: string; impressions: number }[];
}

interface AdsPageProps {
    settings: AdSettingsData;
    analytics: Analytics;
    range: number;
}

// Plain-English names for the VAST error codes the player reports
const ERROR_NAMES: Record<number, string> = {
    202: 'Ad longer than the allowed duration',
    301: 'VAST request timed out',
    303: 'No ad returned (no fill)',
    402: 'Ad video did not start in time',
    403: 'No playable video file',
    405: 'Ad video failed to play',
    900: 'Unknown error',
};

const inputClass = 'w-full px-3.5 py-2.5 bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl font-semibold';
const labelClass = 'block font-bold text-[#211533] uppercase mb-1';
const hintClass = 'text-[11px] text-[#746783] mt-1 font-medium normal-case';

const fmt = (n: number) => n.toLocaleString();
const pct = (n: number | null) => (n === null ? '—' : `${n}%`);

function Toggle({
    checked,
    onChange,
    label,
    hint,
}: {
    checked: boolean;
    onChange: (v: boolean) => void;
    label: string;
    hint?: string;
}) {
    return (
        <label className="flex items-start gap-3 cursor-pointer">
            <input
                type="checkbox"
                checked={checked}
                onChange={(e) => onChange(e.target.checked)}
                className="mt-0.5 rounded text-[#7C3AED]"
            />
            <span>
                <span className="font-bold text-[#211533]">{label}</span>
                {hint && <span className="block text-[11px] text-[#746783] font-medium">{hint}</span>}
            </span>
        </label>
    );
}

export default function AdminAds({ settings, analytics, range }: AdsPageProps) {
    const [tab, setTab] = useState<'settings' | 'analytics'>('settings');

    const { data, setData, post, processing, errors } = useForm<AdSettingsData>({ ...settings });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/admin/ads', { preserveScroll: true });
    };

    const num = (key: keyof AdSettingsData) => (e: React.ChangeEvent<HTMLInputElement>) =>
        setData(key, (parseInt(e.target.value, 10) || 0) as never);

    const maxDaily = Math.max(1, ...analytics.daily.map((d) => d.requests));

    const stat = (label: string, value: string, sub?: string) => (
        <div className="bg-[#FAF8FF] border border-[#E9DDFB] rounded-2xl p-4">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#746783]">{label}</p>
            <p className="text-2xl font-black text-[#211533] mt-1">{value}</p>
            {sub && <p className="text-[11px] text-[#746783] font-semibold mt-0.5">{sub}</p>}
        </div>
    );

    const placementRow = (name: string, c: EventCounts) => (
        <tr key={name} className="border-t border-[#F5F0FF]">
            <td className="py-2.5 pr-3 font-bold text-[#211533]">{name}</td>
            <td className="py-2.5 px-3 text-right tabular-nums">{fmt(c.request)}</td>
            <td className="py-2.5 px-3 text-right tabular-nums">{fmt(c.impression)}</td>
            <td className="py-2.5 px-3 text-right tabular-nums">{fmt(c.complete)}</td>
            <td className="py-2.5 px-3 text-right tabular-nums">{fmt(c.skip)}</td>
            <td className="py-2.5 px-3 text-right tabular-nums">{fmt(c.click)}</td>
            <td className="py-2.5 pl-3 text-right tabular-nums text-[#EF4444]">{fmt(c.error)}</td>
        </tr>
    );

    return (
        <AdminLayout title="Advertisements">
            <Head title="Admin - Advertisements" />

            <div className="bg-white rounded-3xl border border-[#E9DDFB] p-6 md:p-8 shadow-sm max-w-4xl space-y-6">
                <div className="flex items-center gap-3 pb-4 border-b border-[#F5F0FF]">
                    <div className="p-2.5 rounded-xl bg-[#EDE3FF] text-[#7C3AED]">
                        <Megaphone className="w-5 h-5" />
                    </div>
                    <div className="flex-1">
                        <h2 className="text-lg font-extrabold text-[#211533]">Video Advertising (VAST)</h2>
                        <p className="text-xs text-[#746783]">
                            Pre-roll and mid-roll ads on live streams from any VAST provider (HilltopAds, Google Ad Manager, and others).
                        </p>
                    </div>
                    <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${
                            settings.enabled ? 'bg-[#DCFCE7] text-[#16A34A]' : 'bg-[#F3F4F6] text-[#6B7280]'
                        }`}
                    >
                        {settings.enabled ? 'Ads on' : 'Ads off'}
                    </span>
                </div>

                <div className="flex gap-2">
                    {([
                        ['settings', 'Settings', SlidersHorizontal],
                        ['analytics', 'Analytics', BarChart3],
                    ] as const).map(([key, label, Icon]) => (
                        <button
                            key={key}
                            type="button"
                            onClick={() => setTab(key)}
                            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition ${
                                tab === key ? 'bg-[#7C3AED] text-white shadow' : 'bg-[#FAF8FF] text-[#746783] hover:bg-[#EDE3FF]'
                            }`}
                        >
                            <Icon className="w-4 h-4" />
                            {label}
                        </button>
                    ))}
                </div>

                {tab === 'settings' && (
                    <form onSubmit={submit} className="space-y-6 text-xs">
                        {/* Master switch */}
                        <div className="p-4 rounded-2xl bg-[#FAF8FF] border border-[#E9DDFB]">
                            <Toggle
                                checked={data.enabled}
                                onChange={(v) => setData('enabled', v)}
                                label="Enable advertisements"
                                hint="Global on/off. Nothing below has any effect while this is off. Channel owners never see ads on their own stream."
                            />
                        </div>

                        {/* Pre-roll */}
                        <section className="space-y-3">
                            <h3 className="text-sm font-extrabold text-[#211533]">Pre-roll</h3>
                            <Toggle
                                checked={data.preroll_enabled}
                                onChange={(v) => setData('preroll_enabled', v)}
                                label="Show an ad before the live stream starts"
                            />
                            <div>
                                <label className={labelClass}>Pre-roll VAST URL</label>
                                <input
                                    type="url"
                                    value={data.preroll_vast_url}
                                    onChange={(e) => setData('preroll_vast_url', e.target.value)}
                                    placeholder="https://example-adnetwork.com/vast?zone=1234"
                                    className={`${inputClass} font-mono`}
                                />
                                {errors.preroll_vast_url && <p className="text-[#EF4444] font-semibold mt-1">{errors.preroll_vast_url}</p>}
                                <p className={hintClass}>
                                    The VAST tag from your ad provider. Must start with https://. Macros such as [TIMESTAMP], [CACHEBUSTER],
                                    [PAGEURL], [DOMAIN], [WIDTH] and [HEIGHT] are filled in automatically.
                                </p>
                            </div>
                            <div className="max-w-xs">
                                <label className={labelClass}>Frequency: minutes between pre-rolls</label>
                                <input
                                    type="number"
                                    min={0}
                                    max={1440}
                                    value={data.preroll_cooldown_minutes}
                                    onChange={num('preroll_cooldown_minutes')}
                                    className={inputClass}
                                />
                                {errors.preroll_cooldown_minutes && <p className="text-[#EF4444] font-semibold mt-1">{errors.preroll_cooldown_minutes}</p>}
                                <p className={hintClass}>A viewer who just saw a pre-roll won't get another one for this long. 0 = every time.</p>
                            </div>
                        </section>

                        {/* Mid-roll */}
                        <section className="space-y-3 pt-4 border-t border-[#F5F0FF]">
                            <h3 className="text-sm font-extrabold text-[#211533]">Mid-roll</h3>
                            <Toggle
                                checked={data.midroll_enabled}
                                onChange={(v) => setData('midroll_enabled', v)}
                                label="Interrupt the live stream with an ad every so often"
                                hint="After the ad the viewer is returned to the live edge, so they do not fall behind."
                            />
                            <div>
                                <label className={labelClass}>Mid-roll VAST URL</label>
                                <input
                                    type="url"
                                    value={data.midroll_vast_url}
                                    onChange={(e) => setData('midroll_vast_url', e.target.value)}
                                    placeholder="Leave empty to reuse the pre-roll URL"
                                    className={`${inputClass} font-mono`}
                                />
                                {errors.midroll_vast_url && <p className="text-[#EF4444] font-semibold mt-1">{errors.midroll_vast_url}</p>}
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className={labelClass}>Frequency: minutes between mid-rolls</label>
                                    <input
                                        type="number"
                                        min={2}
                                        max={180}
                                        value={data.midroll_interval_minutes}
                                        onChange={num('midroll_interval_minutes')}
                                        className={inputClass}
                                    />
                                    {errors.midroll_interval_minutes && <p className="text-[#EF4444] font-semibold mt-1">{errors.midroll_interval_minutes}</p>}
                                    <p className={hintClass}>Counts only time the viewer is actually watching.</p>
                                </div>
                                <div>
                                    <label className={labelClass}>Max mid-rolls per viewing session</label>
                                    <input
                                        type="number"
                                        min={1}
                                        max={20}
                                        value={data.midroll_max_per_view}
                                        onChange={num('midroll_max_per_view')}
                                        className={inputClass}
                                    />
                                    {errors.midroll_max_per_view && <p className="text-[#EF4444] font-semibold mt-1">{errors.midroll_max_per_view}</p>}
                                </div>
                            </div>
                        </section>

                        {/* Ad rules */}
                        <section className="space-y-3 pt-4 border-t border-[#F5F0FF]">
                            <h3 className="text-sm font-extrabold text-[#211533]">Ad rules</h3>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className={labelClass}>Max ad duration (seconds)</label>
                                    <input
                                        type="number"
                                        min={5}
                                        max={180}
                                        value={data.max_ad_duration}
                                        onChange={num('max_ad_duration')}
                                        className={inputClass}
                                    />
                                    {errors.max_ad_duration && <p className="text-[#EF4444] font-semibold mt-1">{errors.max_ad_duration}</p>}
                                    <p className={hintClass}>Longer ads are skipped and the stream starts straight away.</p>
                                </div>
                                <div>
                                    <label className={labelClass}>Ad load timeout (seconds)</label>
                                    <input
                                        type="number"
                                        min={3}
                                        max={30}
                                        value={data.load_timeout}
                                        onChange={num('load_timeout')}
                                        className={inputClass}
                                    />
                                    {errors.load_timeout && <p className="text-[#EF4444] font-semibold mt-1">{errors.load_timeout}</p>}
                                    <p className={hintClass}>If the ad has not loaded by then, the viewer gets the stream instead.</p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className={labelClass}>Skip option</label>
                                    <select
                                        value={data.skip_mode}
                                        onChange={(e) => setData('skip_mode', e.target.value as AdSettingsData['skip_mode'])}
                                        className={inputClass}
                                    >
                                        <option value="provider">Only where the ad allows it (recommended)</option>
                                        <option value="always">Always allow skipping</option>
                                        <option value="never">Never allow skipping</option>
                                    </select>
                                    <p className={hintClass}>
                                        "Always" lets viewers skip even ads their provider marked unskippable. Check your provider's terms first.
                                    </p>
                                </div>
                                <div>
                                    <label className={labelClass}>Skip button after (seconds)</label>
                                    <input
                                        type="number"
                                        min={0}
                                        max={60}
                                        value={data.skip_after}
                                        onChange={num('skip_after')}
                                        disabled={data.skip_mode !== 'always'}
                                        className={`${inputClass} disabled:opacity-50`}
                                    />
                                    <p className={hintClass}>Used with "Always allow skipping". Otherwise the ad's own skip time applies.</p>
                                </div>
                            </div>
                        </section>

                        <div className="flex items-start gap-2 p-3 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] font-medium">
                            <TriangleAlert className="w-4 h-4 shrink-0 mt-0.5" />
                            <p>
                                If an ad fails to load, takes too long, or the provider has no ad to show, the stream plays normally and the
                                player pauses ads for that viewer for 2 minutes. Ads never block a stream.
                            </p>
                        </div>

                        <div className="pt-2 flex justify-end">
                            <button
                                type="submit"
                                disabled={processing}
                                className="flex items-center gap-2 px-6 py-2.5 bg-gradient-primary text-white font-bold rounded-xl shadow-md hover:opacity-95 disabled:opacity-50"
                            >
                                <Save className="w-4 h-4" />
                                <span>Save Advertising Settings</span>
                            </button>
                        </div>
                    </form>
                )}

                {tab === 'analytics' && (
                    <div className="space-y-6 text-xs">
                        <div className="flex items-center justify-between">
                            <p className="text-[#746783] font-medium">Reported by viewers' players for the last {range} days.</p>
                            <div className="flex gap-1.5">
                                {[7, 30, 90].map((d) => (
                                    <button
                                        key={d}
                                        type="button"
                                        onClick={() => router.get('/admin/ads', { range: d }, { preserveState: true, preserveScroll: true })}
                                        className={`px-3 py-1.5 rounded-lg font-bold ${
                                            range === d ? 'bg-[#7C3AED] text-white' : 'bg-[#FAF8FF] text-[#746783] hover:bg-[#EDE3FF]'
                                        }`}
                                    >
                                        {d}d
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                            {stat('Ad requests', fmt(analytics.totals.request))}
                            {stat('Impressions', fmt(analytics.totals.impression), `Fill rate ${pct(analytics.rates.fill)}`)}
                            {stat('Completed', fmt(analytics.totals.complete), `Completion ${pct(analytics.rates.completion)}`)}
                            {stat('Skipped', fmt(analytics.totals.skip), `Skip rate ${pct(analytics.rates.skip)}`)}
                            {stat('Clicks', fmt(analytics.totals.click), `CTR ${pct(analytics.rates.ctr)}`)}
                            {stat('Errors', fmt(analytics.totals.error), `Error rate ${pct(analytics.rates.error)}`)}
                            {stat('Reached 50%', fmt(analytics.totals.midpoint))}
                            {stat('Reached 75%', fmt(analytics.totals.third_quartile))}
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-xs">
                                <thead>
                                    <tr className="text-[10px] uppercase tracking-wider text-[#746783]">
                                        <th className="text-left pb-2 pr-3">Placement</th>
                                        <th className="text-right pb-2 px-3">Requests</th>
                                        <th className="text-right pb-2 px-3">Impressions</th>
                                        <th className="text-right pb-2 px-3">Completed</th>
                                        <th className="text-right pb-2 px-3">Skipped</th>
                                        <th className="text-right pb-2 px-3">Clicks</th>
                                        <th className="text-right pb-2 pl-3">Errors</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {placementRow('Pre-roll', analytics.byPlacement.preroll)}
                                    {placementRow('Mid-roll', analytics.byPlacement.midroll)}
                                </tbody>
                            </table>
                        </div>

                        <div>
                            <h3 className="text-sm font-extrabold text-[#211533] mb-2">Daily</h3>
                            {analytics.daily.length === 0 ? (
                                <p className="text-[#746783] font-medium">No ad activity in this period yet.</p>
                            ) : (
                                <div className="space-y-1.5">
                                    {analytics.daily.map((d) => (
                                        <div key={d.day} className="flex items-center gap-3">
                                            <span className="w-24 shrink-0 font-semibold text-[#746783] tabular-nums">{d.day}</span>
                                            <div className="flex-1 h-5 bg-[#FAF8FF] rounded-md overflow-hidden relative">
                                                <div
                                                    className="absolute inset-y-0 left-0 bg-[#EDE3FF]"
                                                    style={{ width: `${(d.requests / maxDaily) * 100}%` }}
                                                />
                                                <div
                                                    className="absolute inset-y-0 left-0 bg-[#7C3AED]"
                                                    style={{ width: `${(d.impressions / maxDaily) * 100}%` }}
                                                />
                                            </div>
                                            <span className="w-44 shrink-0 text-right tabular-nums font-semibold text-[#211533]">
                                                {fmt(d.impressions)} / {fmt(d.requests)}
                                                {d.errors > 0 && <span className="text-[#EF4444]"> · {fmt(d.errors)} err</span>}
                                            </span>
                                        </div>
                                    ))}
                                    <p className="text-[11px] text-[#746783] font-medium pt-1">
                                        Bars: impressions (dark) out of requests (light). Numbers read "impressions / requests".
                                    </p>
                                </div>
                            )}
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <h3 className="text-sm font-extrabold text-[#211533] mb-2">Errors</h3>
                                {analytics.errors.length === 0 ? (
                                    <p className="text-[#746783] font-medium">No ad errors reported.</p>
                                ) : (
                                    <ul className="space-y-2">
                                        {analytics.errors.map((e, i) => (
                                            <li key={`${e.code}-${i}`} className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA]">
                                                <div className="flex justify-between gap-3 font-bold text-[#991B1B]">
                                                    <span>
                                                        {e.code !== null ? `${e.code} · ${ERROR_NAMES[e.code] ?? 'Error'}` : 'Error'}
                                                    </span>
                                                    <span className="tabular-nums">{fmt(e.total)}</span>
                                                </div>
                                                {e.sample && <p className="text-[11px] text-[#B91C1C] mt-0.5 break-words">{e.sample}</p>}
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>

                            <div>
                                <h3 className="text-sm font-extrabold text-[#211533] mb-2">Top streams by impressions</h3>
                                {analytics.topStreams.length === 0 ? (
                                    <p className="text-[#746783] font-medium">No impressions yet.</p>
                                ) : (
                                    <ul className="space-y-2">
                                        {analytics.topStreams.map((s) => (
                                            <li key={s.id} className="flex justify-between gap-3 p-3 rounded-xl bg-[#FAF8FF] border border-[#E9DDFB]">
                                                <span className="font-bold text-[#211533] truncate">{s.title}</span>
                                                <span className="font-extrabold text-[#7C3AED] tabular-nums">{fmt(Number(s.impressions))}</span>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </AdminLayout>
    );
}
