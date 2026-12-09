import { useEffect, useState } from 'react';
import { Activity, AlertTriangle, CheckCircle2, WifiOff } from 'lucide-react';
import { api } from '@/lib/http';

type Track = string | { codec?: string; width?: number; height?: number; profile?: string; sample_rate?: number; channels?: number };

interface QualityHealth {
    quality: string;
    online: boolean;
    online_since: string | null;
    bitrate_kbps: number | null;
    target_kbps: number;
    frames_in_error: number | null;
    new_frames_in_error: number | null;
    viewers: number;
    tracks: Track[];
}

interface Health {
    api_reachable: boolean;
    live: boolean;
    qualities: QualityHealth[];
    keyframe: { seconds: number; too_long: boolean; segments: number } | null;
    warnings: string[];
    checked_at: string;
}

const LIVE_POLL_MS = 5000;
const OFFLINE_POLL_MS = 15000;

function describeTrack(t: Track): string {
    if (typeof t === 'string') return t;
    const parts = [t.codec];
    if (t.width && t.height) parts.push(`${t.width}×${t.height}`);
    if (t.sample_rate) parts.push(`${Math.round(t.sample_rate / 1000)} kHz`);
    return parts.filter(Boolean).join(' ');
}

/** Bitrate vs the recommended rate: good at >= 80%, warning at >= 50%, critical below. */
function bitrateStatus(q: QualityHealth): 'good' | 'warning' | 'critical' | 'unknown' {
    if (q.bitrate_kbps === null) return 'unknown';
    const ratio = q.bitrate_kbps / q.target_kbps;
    if (ratio >= 0.8) return 'good';
    if (ratio >= 0.5) return 'warning';
    return 'critical';
}

const STATUS_STYLE = {
    good: { bar: '#16A34A', text: 'text-[#15803D]', label: 'Good' },
    warning: { bar: '#F59E0B', text: 'text-[#B45309]', label: 'Low' },
    critical: { bar: '#DC2626', text: 'text-[#B91C1C]', label: 'Very low' },
    unknown: { bar: '#C4B5FD', text: 'text-[#746783]', label: 'Measuring…' },
} as const;

export default function StreamHealthPanel() {
    const [health, setHealth] = useState<Health | null>(null);
    const [error, setError] = useState(false);

    useEffect(() => {
        let cancelled = false;
        let timer: ReturnType<typeof setTimeout>;

        const load = async () => {
            let live = false;
            if (document.visibilityState === 'visible') {
                try {
                    const data = await api<Health>('/dashboard/stream-health');
                    if (cancelled) return;
                    setHealth(data);
                    setError(false);
                    live = data.live;
                } catch {
                    if (!cancelled) setError(true);
                }
            }
            if (!cancelled) timer = setTimeout(load, live ? LIVE_POLL_MS : OFFLINE_POLL_MS);
        };
        load();
        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, []);

    const header = (
        <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#7C3AED]" />
            <h2 className="text-sm font-extrabold text-[#211533]">Stream health</h2>
            {health?.live && <span className="ml-auto text-[11px] text-[#9B91A7]">Updates every 5 seconds</span>}
        </div>
    );

    if (!health) {
        return (
            <section className="bg-white rounded-3xl border border-[#E9DDFB] p-6 shadow-sm space-y-2" aria-live="polite">
                {header}
                <p className="text-xs text-[#9B91A7]">{error ? "Couldn't reach the health check. Retrying…" : 'Checking…'}</p>
            </section>
        );
    }

    if (!health.api_reachable) {
        return (
            <section className="bg-white rounded-3xl border border-[#E9DDFB] p-6 shadow-sm space-y-2">
                {header}
                <p className="text-xs text-[#746783] flex items-center gap-2">
                    <WifiOff className="w-4 h-4 text-[#B45309]" />
                    The media server's API isn't reachable, so health data isn't available. Check that MediaMTX is running with its API enabled.
                </p>
            </section>
        );
    }

    if (!health.live) {
        return (
            <section className="bg-white rounded-3xl border border-[#E9DDFB] p-6 shadow-sm space-y-2">
                {header}
                <p className="text-xs text-[#746783]">Not receiving video. Bitrate, dropped frames and keyframe checks show here once OBS starts streaming.</p>
            </section>
        );
    }

    return (
        <section className="bg-white rounded-3xl border border-[#E9DDFB] p-6 shadow-sm space-y-4" aria-labelledby="health-heading">
            {header}

            {health.warnings.length === 0 ? (
                <p className="text-xs font-semibold text-[#15803D] flex items-center gap-2" role="status">
                    <CheckCircle2 className="w-4 h-4" /> Everything looks healthy.
                </p>
            ) : (
                <ul className="space-y-1.5" role="status">
                    {health.warnings.map((w) => (
                        <li key={w} className="text-xs text-[#211533] flex items-start gap-2 bg-[#FFFBEB] border border-[#FDE68A] rounded-xl px-3 py-2">
                            <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0 mt-px" />
                            <span>{w}</span>
                        </li>
                    ))}
                </ul>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                {health.qualities.map((q) => {
                    const status = q.online ? bitrateStatus(q) : null;
                    const style = status ? STATUS_STYLE[status] : null;
                    const pct = q.bitrate_kbps !== null ? Math.min(100, (q.bitrate_kbps / q.target_kbps) * 100) : 0;
                    return (
                        <div key={q.quality} className="rounded-2xl border border-[#F0EAFB] p-4 space-y-2">
                            <div className="flex items-center justify-between">
                                <span className="font-extrabold text-sm text-[#211533]">{q.quality}</span>
                                {q.online ? (
                                    <span className={`text-[11px] font-bold ${style!.text}`}>{style!.label}</span>
                                ) : (
                                    <span className="text-[11px] font-bold text-[#B91C1C]">Not receiving</span>
                                )}
                            </div>
                            {q.online && (
                                <>
                                    <p className="text-lg font-extrabold text-[#211533] tabular-nums">
                                        {q.bitrate_kbps !== null ? q.bitrate_kbps.toLocaleString() : '—'}
                                        <span className="text-[11px] font-semibold text-[#746783]"> / {q.target_kbps.toLocaleString()} kbps</span>
                                    </p>
                                    <div
                                        className="h-1.5 rounded-full bg-[#F5F0FF]"
                                        role="meter"
                                        aria-label={`${q.quality} bitrate`}
                                        aria-valuemin={0}
                                        aria-valuemax={q.target_kbps}
                                        aria-valuenow={q.bitrate_kbps ?? 0}
                                    >
                                        <div className="h-1.5 rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: style!.bar }} />
                                    </div>
                                    <dl className="text-[11px] text-[#746783] grid grid-cols-2 gap-x-2 gap-y-0.5">
                                        <dt>Damaged frames</dt>
                                        <dd className="text-right tabular-nums text-[#211533]">
                                            {q.frames_in_error ?? '—'}
                                            {q.new_frames_in_error ? <span className="text-[#B91C1C] font-bold"> (+{q.new_frames_in_error})</span> : null}
                                        </dd>
                                        <dt>Watching</dt>
                                        <dd className="text-right tabular-nums text-[#211533]">{q.viewers}</dd>
                                    </dl>
                                    {q.tracks.length > 0 && (
                                        <p className="text-[10px] text-[#9B91A7] truncate" title={q.tracks.map(describeTrack).join(', ')}>
                                            {q.tracks.map(describeTrack).join(' · ')}
                                        </p>
                                    )}
                                </>
                            )}
                        </div>
                    );
                })}
            </div>

            <p className="text-[11px] text-[#746783]">
                Keyframe interval:{' '}
                {health.keyframe ? (
                    <strong className={health.keyframe.too_long ? 'text-[#B45309]' : 'text-[#15803D]'}>
                        about {health.keyframe.seconds}s {health.keyframe.too_long ? '(set 2s in OBS)' : '(good)'}
                    </strong>
                ) : (
                    'measuring…'
                )}
                {' · '}Frame rate isn't reported by the media server; check it in OBS's stats window.
            </p>
        </section>
    );
}
