import { Head, Link } from '@inertiajs/react';
import DashboardLayout from '@/Components/DashboardLayout';
import { BarChart, formatDuration } from '@/Components/Charts';
import { BarChart3, ChevronRight, Radio } from 'lucide-react';

interface StreamRow {
    id: number;
    unique_id: string;
    title: string;
    category: string | null;
    is_live: boolean;
    started_at: string | null;
    duration_seconds: number;
    peak_viewers: number;
    total_views: number;
    watch_hours: number;
    chat_messages: number;
}

interface Props {
    streams: StreamRow[];
    totals: {
        streams: number;
        hours_streamed: number;
        watch_hours: number;
        peak_viewers: number;
        new_followers: number;
        chat_messages: number;
    };
}

function Stat({ label, value }: { label: string; value: string }) {
    return (
        <div className="bg-white rounded-2xl border border-[#E9DDFB] p-4 shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#746783]">{label}</p>
            <p className="text-2xl font-extrabold text-[#211533] tabular-nums mt-1">{value}</p>
        </div>
    );
}

export default function Analytics({ streams, totals }: Props) {
    // Oldest first so the chart reads left to right in time
    const chronological = [...streams].reverse();
    const dateOf = (s: StreamRow) => (s.started_at ? new Date(s.started_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '—');

    return (
        <DashboardLayout title="Analytics">
            <Head title="Analytics" />

            <div className="space-y-8 max-w-6xl">
                <section aria-labelledby="totals-heading" className="space-y-3">
                    <h2 id="totals-heading" className="text-sm font-extrabold text-[#211533]">Last 30 days</h2>
                    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
                        <Stat label="Streams" value={totals.streams.toLocaleString()} />
                        <Stat label="Hours streamed" value={totals.hours_streamed.toLocaleString()} />
                        <Stat label="Hours watched" value={totals.watch_hours.toLocaleString()} />
                        <Stat label="Peak viewers" value={totals.peak_viewers.toLocaleString()} />
                        <Stat label="New followers" value={totals.new_followers.toLocaleString()} />
                        <Stat label="Chat messages" value={totals.chat_messages.toLocaleString()} />
                    </div>
                </section>

                {streams.length === 0 ? (
                    <div className="bg-white rounded-3xl border border-[#E9DDFB] p-12 text-center space-y-2">
                        <BarChart3 className="w-10 h-10 text-[#C084FC] mx-auto" />
                        <h3 className="font-extrabold text-[#211533]">No streams yet</h3>
                        <p className="text-xs text-[#746783]">Go live and your viewer numbers, watch time and chat activity show up here.</p>
                    </div>
                ) : (
                    <>
                        <section className="bg-white rounded-3xl border border-[#E9DDFB] p-6 shadow-sm" aria-labelledby="peak-heading">
                            <h2 id="peak-heading" className="text-sm font-extrabold text-[#211533]">Peak viewers per stream</h2>
                            <p className="text-xs text-[#746783] mb-4">Your last {streams.length} streams, oldest on the left.</p>
                            <BarChart
                                points={chronological.map((s, i) => ({ x: i, y: s.peak_viewers }))}
                                bucket={1}
                                xMax={chronological.length}
                                formatX={(i) => {
                                    const s = chronological[Math.min(chronological.length - 1, Math.floor(i))];
                                    return s ? dateOf(s) : '';
                                }}
                                formatY={(v) => `${v.toLocaleString()} peak viewers`}
                                title="Peak viewers per stream"
                                columns={['Stream date', 'Peak viewers']}
                            />
                        </section>

                        <section className="bg-white rounded-3xl border border-[#E9DDFB] shadow-sm overflow-hidden" aria-labelledby="streams-heading">
                            <h2 id="streams-heading" className="text-sm font-extrabold text-[#211533] px-6 pt-6 pb-3">Streams</h2>
                            <div className="overflow-x-auto">
                                <table className="w-full text-xs">
                                    <thead className="bg-[#FAF8FF] text-[#746783]">
                                        <tr>
                                            <th scope="col" className="text-left font-bold px-6 py-2">Stream</th>
                                            <th scope="col" className="text-right font-bold px-3 py-2">Length</th>
                                            <th scope="col" className="text-right font-bold px-3 py-2">Peak</th>
                                            <th scope="col" className="text-right font-bold px-3 py-2">Views</th>
                                            <th scope="col" className="text-right font-bold px-3 py-2">Hours watched</th>
                                            <th scope="col" className="text-right font-bold px-3 py-2">Chat</th>
                                            <th scope="col" className="px-3 py-2"><span className="sr-only">Details</span></th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {streams.map((s) => (
                                            <tr key={s.id} className="border-t border-[#F5F0FF] hover:bg-[#FAF8FF]">
                                                <td className="px-6 py-3 max-w-[320px]">
                                                    <Link href={`/dashboard/analytics/${s.id}`} className="font-bold text-[#211533] hover:text-[#7C3AED] line-clamp-1">
                                                        {s.title}
                                                    </Link>
                                                    <span className="text-[11px] text-[#746783] flex items-center gap-1.5">
                                                        {s.is_live && (
                                                            <span className="inline-flex items-center gap-1 text-[#EF4444] font-bold"><Radio className="w-3 h-3" />Live</span>
                                                        )}
                                                        {dateOf(s)}{s.category ? ` · ${s.category}` : ''}
                                                    </span>
                                                </td>
                                                <td className="px-3 py-3 text-right tabular-nums">{formatDuration(s.duration_seconds)}</td>
                                                <td className="px-3 py-3 text-right tabular-nums">{s.peak_viewers.toLocaleString()}</td>
                                                <td className="px-3 py-3 text-right tabular-nums">{s.total_views.toLocaleString()}</td>
                                                <td className="px-3 py-3 text-right tabular-nums">{s.watch_hours.toLocaleString()}</td>
                                                <td className="px-3 py-3 text-right tabular-nums">{s.chat_messages.toLocaleString()}</td>
                                                <td className="px-3 py-3 text-right">
                                                    <Link href={`/dashboard/analytics/${s.id}`} aria-label={`Details for ${s.title}`} className="text-[#7C3AED]">
                                                        <ChevronRight className="w-4 h-4" />
                                                    </Link>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </section>
                    </>
                )}
            </div>
        </DashboardLayout>
    );
}
