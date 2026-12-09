import { Head, Link } from '@inertiajs/react';
import DashboardLayout from '@/Components/DashboardLayout';
import { AreaChart, BarChart, RankedBars, formatDuration, formatMinutesIn } from '@/Components/Charts';
import { ArrowLeft, Radio } from 'lucide-react';

interface Props {
    stream: {
        id: number;
        unique_id: string;
        title: string;
        category: string | null;
        is_live: boolean;
        started_at: string | null;
        ended_at: string | null;
        duration_seconds: number;
    };
    summary: {
        peak_viewers: number;
        average_viewers: number | null;
        total_views: number;
        unique_viewers: number;
        logged_in_viewers: number;
        watch_hours: number;
        average_watch_seconds: number;
        chat_messages: number;
        unique_chatters: number;
        new_followers: number;
    };
    viewerTimeline: { minute: number; viewers: number }[];
    chatTimeline: { minute: number; messages: number }[];
    chatBucketMinutes: number;
    sources: { source: string; viewers: number }[];
}

const SOURCE_LABELS: Record<string, string> = {
    direct: 'Direct link or typed URL',
    home: 'Home page',
    browse: 'Browse',
    following: 'Following page',
    category: 'Category pages',
    search: 'Search',
    channel: 'Your channel page',
    video: 'Your past videos',
    stream: 'Another stream',
    notification: 'Go-live alerts',
    embed: 'Embedded player on other sites',
    other: 'Other',
    unknown: 'Not recorded',
};

function sourceLabel(source: string): string {
    if (source.startsWith('external:')) return source.slice('external:'.length);
    return SOURCE_LABELS[source] ?? source;
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
    return (
        <div className="bg-white rounded-2xl border border-[#E9DDFB] p-4 shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#746783]">{label}</p>
            <p className="text-2xl font-extrabold text-[#211533] tabular-nums mt-1">{value}</p>
            {hint && <p className="text-[11px] text-[#9B91A7] mt-0.5">{hint}</p>}
        </div>
    );
}

export default function StreamAnalytics({ stream, summary, viewerTimeline, chatTimeline, chatBucketMinutes, sources }: Props) {
    const lengthMinutes = Math.max(1, Math.ceil(stream.duration_seconds / 60));
    const totalSourced = sources.reduce((n, s) => n + s.viewers, 0);

    return (
        <DashboardLayout title="Stream analytics">
            <Head title={`Analytics: ${stream.title}`} />

            <div className="space-y-6 max-w-6xl">
                <div className="space-y-2">
                    <Link href="/dashboard/analytics" className="inline-flex items-center gap-1.5 text-xs font-bold text-[#7C3AED] hover:underline">
                        <ArrowLeft className="w-3.5 h-3.5" /> All streams
                    </Link>
                    <h2 className="text-xl font-extrabold text-[#211533]">{stream.title}</h2>
                    <p className="text-xs text-[#746783] flex items-center gap-2 flex-wrap">
                        {stream.is_live && <span className="inline-flex items-center gap-1 text-[#EF4444] font-bold"><Radio className="w-3 h-3" />Live now</span>}
                        {stream.started_at && <span>{new Date(stream.started_at).toLocaleString()}</span>}
                        <span>· {formatDuration(stream.duration_seconds)}</span>
                        {stream.category && <span>· {stream.category}</span>}
                    </p>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <Stat label="Peak viewers" value={summary.peak_viewers.toLocaleString()} />
                    <Stat label="Average viewers" value={summary.average_viewers !== null ? summary.average_viewers.toLocaleString() : '—'} />
                    <Stat label="Average watch time" value={formatDuration(summary.average_watch_seconds)} hint="per viewer who watched" />
                    <Stat label="Hours watched" value={summary.watch_hours.toLocaleString()} />
                    <Stat label="Unique viewers" value={summary.unique_viewers.toLocaleString()} hint={`${summary.logged_in_viewers.toLocaleString()} signed in`} />
                    <Stat label="Chat messages" value={summary.chat_messages.toLocaleString()} hint={`from ${summary.unique_chatters.toLocaleString()} chatters`} />
                    <Stat label="New followers" value={summary.new_followers.toLocaleString()} hint="during the stream" />
                    <Stat label="Views" value={summary.total_views.toLocaleString()} />
                </div>

                <section className="bg-white rounded-3xl border border-[#E9DDFB] p-6 shadow-sm" aria-labelledby="viewers-heading">
                    <h3 id="viewers-heading" className="text-sm font-extrabold text-[#211533]">Viewers over time</h3>
                    <p className="text-xs text-[#746783] mb-4">Hours:minutes into the stream. Sampled every minute.</p>
                    {viewerTimeline.length < 2 ? (
                        <p className="text-xs text-[#9B91A7] py-8 text-center">
                            Not enough samples yet. Viewer counts are recorded each minute while you're live (the scheduler must be running).
                        </p>
                    ) : (
                        <AreaChart
                            points={viewerTimeline.map((p) => ({ x: p.minute, y: p.viewers }))}
                            xMax={Math.max(lengthMinutes, viewerTimeline[viewerTimeline.length - 1].minute)}
                            formatX={(m) => `${formatMinutesIn(m)} in`}
                            formatY={(v) => `${v.toLocaleString()} viewers`}
                            title="Viewers over time"
                            columns={['Time into stream', 'Viewers']}
                        />
                    )}
                </section>

                <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
                    <section className="lg:col-span-3 bg-white rounded-3xl border border-[#E9DDFB] p-6 shadow-sm" aria-labelledby="chat-heading">
                        <h3 id="chat-heading" className="text-sm font-extrabold text-[#211533]">Chat activity</h3>
                        <p className="text-xs text-[#746783] mb-4">Messages per {chatBucketMinutes === 1 ? 'minute' : `${chatBucketMinutes} minutes`}.</p>
                        {chatTimeline.length === 0 ? (
                            <p className="text-xs text-[#9B91A7] py-8 text-center">No chat messages in this stream.</p>
                        ) : (
                            <BarChart
                                points={chatTimeline.map((p) => ({ x: p.minute, y: p.messages }))}
                                bucket={chatBucketMinutes}
                                xMax={Math.max(lengthMinutes, chatTimeline[chatTimeline.length - 1].minute + chatBucketMinutes)}
                                formatX={(m) => `${formatMinutesIn(m)} in`}
                                formatY={(v) => `${v.toLocaleString()} messages`}
                                title="Chat messages over time"
                                columns={['Time into stream', 'Messages']}
                            />
                        )}
                    </section>

                    <section className="lg:col-span-2 bg-white rounded-3xl border border-[#E9DDFB] p-6 shadow-sm" aria-labelledby="sources-heading">
                        <h3 id="sources-heading" className="text-sm font-extrabold text-[#211533]">Where viewers came from</h3>
                        <p className="text-xs text-[#746783] mb-4">Share of viewer sessions.</p>
                        {sources.length === 0 ? (
                            <p className="text-xs text-[#9B91A7] py-8 text-center">No viewers recorded.</p>
                        ) : (
                            <RankedBars
                                title="Viewer sources"
                                items={sources.slice(0, 8).map((s) => ({ label: sourceLabel(s.source), value: s.viewers }))}
                                formatValue={(v) => `${v.toLocaleString()} · ${Math.round((v / Math.max(1, totalSourced)) * 100)}%`}
                            />
                        )}
                    </section>
                </div>
            </div>
        </DashboardLayout>
    );
}
