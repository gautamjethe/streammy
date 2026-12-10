import React, { useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import { Category, Stream } from '@/types';
import Navbar from '@/Components/Navbar';
import Footer from '@/Components/Footer';
import StreamCard from '@/Components/StreamCard';
import FlashMessage from '@/Components/FlashMessage';
import { Eye, Radio, ArrowLeft } from 'lucide-react';

interface CategoryShowProps {
    category: Category;
    streams: {
        data: Stream[];
        links: any[];
        total: number;
    };
}

export default function CategoryShow({ category, streams }: CategoryShowProps) {
    return (
        <div className="min-h-screen bg-[#0D0F14] text-[#ECEEF3] flex flex-col font-sans">
            <Head title={`${category.name} Live Streams`} />
            <Navbar />
            <FlashMessage />

            <main className="flex-1 p-4 md:p-8 w-full max-w-[1920px] mx-auto space-y-8">
                    {/* Category Banner Card */}
                    <div className="bg-[#12141A] rounded-[14px] border border-[#232733] p-6 md:p-8 flex flex-col sm:flex-row items-center gap-6">
                        <img
                            src={category.thumbnail_url || 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=400&auto=format&fit=crop&q=80'}
                            alt={category.name}
                            className="w-28 h-36 rounded-[14px] object-cover ring-2 ring-[#7C3AED]/20 shrink-0"
                        />
                        <div className="space-y-2 text-center sm:text-left flex-1">
                            <Link
                                href="/categories"
                                className="inline-flex items-center gap-1 text-xs font-bold text-[#A78BFA] hover:underline"
                            >
                                <ArrowLeft className="w-3.5 h-3.5" />
                                All Categories
                            </Link>
                            <h1 className="text-[26px] font-extrabold tracking-[-0.02em] text-[#ECEEF3]">{category.name}</h1>
                            <p className="text-sm text-[#9AA1B2] max-w-2xl">{category.description}</p>
                            <div className="flex items-center justify-center sm:justify-start gap-4 pt-1 text-xs font-semibold">
                                <span className="flex items-center gap-1.5 text-[#A78BFA]">
                                    <Eye className="w-4 h-4" />
                                    {category.total_viewers?.toLocaleString() || 0} Viewers
                                </span>
                                <span className="flex items-center gap-1.5 text-[#4ADE80]">
                                    <Radio className="w-4 h-4" />
                                    {category.live_channels_count || 0} Channels Live
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Active Streams */}
                    <section className="space-y-4">
                        <h2 className="text-xl font-bold text-[#ECEEF3]">Live Channels in {category.name}</h2>

                        {streams.data.length === 0 ? (
                            <div className="bg-[#12141A] rounded-[14px] border border-[#232733] p-8 text-center text-[#9AA1B2]">
                                <Radio className="w-8 h-8 text-[#C084FC] mx-auto mb-2" />
                                <p className="font-bold text-sm text-[#ECEEF3]">No channels currently streaming {category.name}</p>
                                <p className="text-xs">Be the first to broadcast in this category from your Streamer Studio!</p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-5">
                                {streams.data.map((stream) => (
                                    <StreamCard key={stream.id} stream={stream} />
                                ))}
                            </div>
                        )}
                    </section>
                </main>

            <Footer />
        </div>
    );
}
