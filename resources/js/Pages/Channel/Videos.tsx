import React, { useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import { Channel, Recording } from '@/types';
import Navbar from '@/Components/Navbar';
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
    return (
        <div className="min-h-screen bg-[#0D0F14] text-[#ECEEF3] flex flex-col font-sans">
            <Head title={`${channel.name} - Videos & Past Broadcasts`} />
            <Navbar />
            <FlashMessage />

            <main className="flex-1 p-4 md:p-8 w-full max-w-[1920px] mx-auto space-y-6">
                    <Link
                        href={`/channel/${channel.slug}`}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#A78BFA] hover:underline"
                    >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        Back to {channel.name}'s Channel
                    </Link>

                    <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-[14px] bg-gradient-primary text-white">
                            <Film className="w-6 h-6" />
                        </div>
                        <div>
                            <h1 className="text-[26px] font-extrabold tracking-[-0.02em] text-[#ECEEF3]">{channel.name}'s Past Broadcasts</h1>
                            <p className="text-xs text-[#9AA1B2]">{recordings.total} recordings available</p>
                        </div>
                    </div>

                    {recordings.data.length === 0 ? (
                        <div className="bg-[#12141A] rounded-[14px] border border-[#232733] p-12 text-center text-[#8A91A3]">
                            No recordings found for this channel.
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                            {recordings.data.map((vod) => (
                                <Link
                                    key={vod.id}
                                    href={`/videos/${vod.unique_id || vod.id}`}
                                    className="group bg-[#12141A] rounded-[14px] border border-[#232733] overflow-hidden purple-shadow hover:shadow-xl transition"
                                >
                                    <div className="relative aspect-video bg-black overflow-hidden">
                                        <img
                                            src={vod.thumbnail_url || 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800&auto=format&fit=crop&q=80'}
                                            alt={vod.title}
                                            className="w-full h-full object-cover transition"
                                        />
                                        <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/80 text-white text-xs font-semibold">
                                            {Math.floor(vod.duration_seconds / 60)} mins
                                        </div>
                                    </div>
                                    <div className="p-4 space-y-1">
                                        <h4 className="font-bold text-sm text-[#ECEEF3] group-hover:text-[#A78BFA] transition line-clamp-1">
                                            {vod.title}
                                        </h4>
                                        <p className="text-xs text-[#9AA1B2] line-clamp-2">
                                            {vod.description?.trim() || 'No description provided.'}
                                        </p>
                                        <p className="text-xs text-[#9AA1B2]">
                                            {vod.views_count.toLocaleString()} views • {new Date(vod.created_at).toLocaleDateString()}
                                        </p>
                                    </div>
                                </Link>
                            ))}
                        </div>
                    )}
                </main>

            <Footer />
        </div>
    );
}
