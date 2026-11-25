import React, { useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import { Channel, Recording } from '@/types';
import Navbar from '@/Components/Navbar';
import Sidebar from '@/Components/Sidebar';
import Footer from '@/Components/Footer';
import FlashMessage from '@/Components/FlashMessage';
import { Film, Play, ArrowLeft } from 'lucide-react';

interface ChannelVideosProps {
    channel: Channel;
    recordings: {
        data: Recording[];
        links: any[];
        total: number;
    };
}

export default function ChannelVideos({ channel, recordings }: ChannelVideosProps) {
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

    return (
        <div className="min-h-screen bg-[#FAF8FF] text-[#211533] flex flex-col font-sans">
            <Head title={`${channel.name} - Videos & Past Broadcasts`} />
            <Navbar onToggleSidebar={() => setSidebarCollapsed(!sidebarCollapsed)} />
            <FlashMessage />

            <div className="flex-1 flex">
                <Sidebar collapsed={sidebarCollapsed} />

                <main className="flex-1 p-4 md:p-8 max-w-7xl mx-auto w-full space-y-6">
                    <Link
                        href={`/channel/${channel.slug}`}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#7C3AED] hover:underline"
                    >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        Back to {channel.name}'s Channel
                    </Link>

                    <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-2xl bg-gradient-primary text-white shadow-md">
                            <Film className="w-6 h-6" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-extrabold text-[#211533]">{channel.name}'s Past Broadcasts</h1>
                            <p className="text-xs text-[#746783]">{recordings.total} recordings available</p>
                        </div>
                    </div>

                    {recordings.data.length === 0 ? (
                        <div className="bg-white rounded-3xl border border-[#E9DDFB] p-12 text-center text-[#9B91A7]">
                            No recordings found for this channel.
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                            {recordings.data.map((vod) => (
                                <Link
                                    key={vod.id}
                                    href={`/videos/${vod.id}`}
                                    className="group bg-white rounded-2xl border border-[#E9DDFB] overflow-hidden purple-shadow hover:shadow-xl transition"
                                >
                                    <div className="relative aspect-video bg-black overflow-hidden">
                                        <img
                                            src={vod.thumbnail_url || 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800&auto=format&fit=crop&q=80'}
                                            alt={vod.title}
                                            className="w-full h-full object-cover group-hover:scale-105 transition"
                                        />
                                        <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/80 text-white text-xs font-semibold">
                                            {Math.floor(vod.duration_seconds / 60)} mins
                                        </div>
                                    </div>
                                    <div className="p-4 space-y-1">
                                        <h4 className="font-bold text-sm text-[#211533] group-hover:text-[#7C3AED] transition line-clamp-1">
                                            {vod.title}
                                        </h4>
                                        <p className="text-xs text-[#746783]">
                                            {vod.views_count.toLocaleString()} views • {new Date(vod.created_at).toLocaleDateString()}
                                        </p>
                                    </div>
                                </Link>
                            ))}
                        </div>
                    )}
                </main>
            </div>

            <Footer />
        </div>
    );
}
