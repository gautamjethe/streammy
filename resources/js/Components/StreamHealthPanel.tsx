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
    good: { bar: '#16A34A', text: 'text-[#4ADE80]', label: 'Good' },
    warning: { bar: '#F59E0B', text: 'text-[#FBBF24]', label: 'Low' },
    critical: { bar: '#DC2626', text: 'text-[#F87171]', label: 'Very low' },
    unknown: { bar: '#C4B5FD', text: 'text-[#9AA1B2]', label: 'Measuring…' },
} as const;

export default function StreamHealthPanel({ compact = false }: { compact?: boolean } = {}) {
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
            <Activity className="w-4 h-4 text-[#A78BFA]" />
            <h2 className="text-sm font-bold text-[#ECEEF3]">Stream health</h2>
            {health?.live && <span className="ml-auto text-[11px] text-[#8A91A3]">Updates every 5 seconds</span>}
        </div>
    );

    if (compact) {
        return <CompactHealth health={health} error={error} />;
    }

    if (!health) {
        return (
            <section className="bg-[#12141A] rounded-[14px] border border-[#232733] p-6 space-y-2" aria-live="polite">
                {header}
                <p className="text-xs text-[#8A91A3]">{error ? "Couldn't reach the health check. Retrying…" : 'Checking…'}</p>
            </section>
        );
    }

    if (!health.api_reachable) {
        return (
            <section className="bg-[#12141A] rounded-[14px] border border-[#232733] p-6 space-y-2">
                {header}
                <p className="text-xs text-[#9AA1B2] flex items-center gap-2">
                    <WifiOff className="w-4 h-4 text-[#FBBF24]" />
                    The media server's API isn't reachable, so health data isn't available. Check that MediaMTX is running with its API enabled.
                </p>
            </section>
        );
    }

    if (!health.live) {
        return (
            <section className="bg-[#12141A] rounded-[14px] border border-[#232733] p-6 space-y-2">
                {header}
                <p className="text-xs text-[#9AA1B2]">Not receiving video. Bitrate, dropped frames and keyframe checks show here once OBS starts streaming.</p>
            </section>
        );
    }

    return (
        <section className="bg-[#12141A] rounded-[14px] border border-[#232733] p-6 space-y-4" aria-labelledby="health-heading">
            {header}

            {health.warnings.length === 0 ? (
                <p className="text-xs font-semibold text-[#4ADE80] flex items-center gap-2" role="status">
                    <CheckCircle2 className="w-4 h-4" /> Everything looks healthy.
                </p>
            ) : (
                <ul className="space-y-1.5" role="status">
                    {health.warnings.map((w) => (
                        <li key={w} className="text-xs text-[#ECEEF3] flex items-start gap-2 bg-[#2A2010] border border-[#4A3A12] rounded-xl px-3 py-2">
                            <AlertTriangle className="w-4 h-4 text-[#FBBF24] shrink-0 mt-px" />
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
                        <div key={q.quality} className="rounded-[14px] border border-[#1C1F28] p-4 space-y-2">
                            <div className="flex items-center justify-between">
                                <span className="font-bold text-sm text-[#ECEEF3]">{q.quality}</span>
                                {q.online ? (
                                    <span className={`text-[11px] font-bold ${style!.text}`}>{style!.label}</span>
                                ) : (
                                    <span className="text-[11px] font-bold text-[#F87171]">Not receiving</span>
                                )}
                            </div>
                            {q.online && (
                                <>
                                    <p className="text-lg font-bold text-[#ECEEF3] tabular-nums">
                                        {q.bitrate_kbps !== null ? q.bitrate_kbps.toLocaleString() : '—'}
                                        <span className="text-[11px] font-semibold text-[#9AA1B2]"> / {q.target_kbps.toLocaleString()} kbps</span>
                                    </p>
                                    <div
                                        className="h-1.5 rounded-full bg-[#181B23]"
                                        role="meter"
                                        aria-label={`${q.quality} bitrate`}
                                        aria-valuemin={0}
                                        aria-valuemax={q.target_kbps}
                                        aria-valuenow={q.bitrate_kbps ?? 0}
                                    >
                                        <div className="h-1.5 rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: style!.bar }} />
                                    </div>
                                    <dl className="text-[11px] text-[#9AA1B2] grid grid-cols-2 gap-x-2 gap-y-0.5">
                                        <dt>Damaged frames</dt>
                                        <dd className="text-right tabular-nums text-[#ECEEF3]">
                                            {q.frames_in_error ?? '—'}
                                            {q.new_frames_in_error ? <span className="text-[#F87171] font-bold"> (+{q.new_frames_in_error})</span> : null}
                                        </dd>
                                        <dt>Watching</dt>
                                        <dd className="text-right tabular-nums text-[#ECEEF3]">{q.viewers}</dd>
                                    </dl>
                                    {q.tracks.length > 0 && (
                                        <p className="text-[10px] text-[#8A91A3] truncate" title={q.tracks.map(describeTrack).join(', ')}>
                                            {q.tracks.map(describeTrack).join(' · ')}
                                        </p>
                                    )}
                                </>
                            )}
                        </div>
                    );
                })}
            </div>

            <p className="text-[11px] text-[#9AA1B2]">
                Keyframe interval:{' '}
                {health.keyframe ? (
                    <strong className={health.keyframe.too_long ? 'text-[#FBBF24]' : 'text-[#4ADE80]'}>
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

/** Card used on the dashboard Overview: one labelled bar per quality plus the keyframe interval. */
function CompactHealth({ health, error }: { health: Health | null; error: boolean }) {
    const rows: { label: string; value: string; pct: number; color: string }[] = [];
    let note: { text: string; tone: string } | null = null;

    if (!health) {
        note = { text: error ? "Couldn't reach the health check. Retrying…" : 'Checking…', tone: 'text-[#8A91A3]' };
    } else if (!health.api_reachable) {
        note = { text: "The media server's API isn't reachable, so health data isn't available.", tone: 'text-[#FBBF24]' };
    } else if (!health.live) {
        note = { text: 'Not receiving video. Bitrate and keyframe checks show here once OBS starts streaming.', tone: 'text-[#8A91A3]' };
    } else {
        for (const q of health.qualities) {
            if (!q.online) {
                rows.push({ label: `${q.quality} bitrate`, value: 'Not receiving', pct: 0, color: '#DC2626' });
                continue;
            }
            const status = bitrateStatus(q);
            const pct = q.bitrate_kbps !== null ? Math.min(100, (q.bitrate_kbps / q.target_kbps) * 100) : 0;
            rows.push({
                label: `${q.quality} bitrate`,
                value: q.bitrate_kbps !== null ? `${(q.bitrate_kbps / 1000).toFixed(1)} Mbps` : 'Measuring…',
                pct,
                color: status === 'warning' ? '#F59E0B' : status === 'critical' ? '#DC2626' : '#7C3AED',
            });
        }
        if (health.keyframe) {
            rows.push({
                label: 'Keyframe interval',
                value: `${health.keyframe.seconds} s`,
                pct: health.keyframe.too_long ? 50 : 100,
                color: health.keyframe.too_long ? '#F59E0B' : '#7C3AED',
            });
        }
        note = health.warnings.length === 0
            ? { text: 'Everything looks healthy', tone: 'text-[#34D399] font-semibold' }
            : { text: health.warnings[0], tone: 'text-[#FBBF24] font-semibold' };
    }

    return (
        <section className="p-[22px] border border-[#232733] rounded-[14px] bg-[#12141A] flex flex-col gap-3.5" aria-live="polite">
            <h2 className="text-[15px] font-bold text-[#ECEEF3]">Stream health</h2>
            {rows.map((r) => (
                <div key={r.label} className="flex flex-col gap-1.5">
                    <div className="flex justify-between text-[13px]">
                        <span className="text-[#9AA1B2]">{r.label}</span>
                        <span className="font-semibold text-[#ECEEF3]">{r.value}</span>
                    </div>
                    <div className="h-1.5 rounded-[3px] bg-[#0D0F14] overflow-hidden" role="meter" aria-label={r.label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(r.pct)}>
                        <div className="h-full rounded-[3px] transition-all" style={{ width: `${r.pct}%`, backgroundColor: r.color }} />
                    </div>
                </div>
            ))}
            {note && <p className={`text-xs ${note.tone}`}>{note.text}</p>}
        </section>
    );
}
