import React, { useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import { Category, Stream } from '@/types';
import Navbar from '@/Components/Navbar';
import Sidebar from '@/Components/Sidebar';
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
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

    return (
        <div className="min-h-screen bg-[#FAF8FF] text-[#211533] flex flex-col font-sans">
            <Head title={`${category.name} Live Streams`} />
            <Navbar onToggleSidebar={() => setSidebarCollapsed(!sidebarCollapsed)} />
            <FlashMessage />

            <div className="flex-1 flex">
                <Sidebar collapsed={sidebarCollapsed} />

                <main className="flex-1 p-4 md:p-8 max-w-7xl mx-auto w-full space-y-8">
                    {/* Category Banner Card */}
                    <div className="bg-white rounded-3xl border border-[#E9DDFB] p-6 md:p-8 flex flex-col sm:flex-row items-center gap-6 shadow-sm">
                        <img
                            src={category.thumbnail_url || 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=400&auto=format&fit=crop&q=80'}
                            alt={category.name}
                            className="w-28 h-36 rounded-2xl object-cover ring-2 ring-[#7C3AED]/20 shadow-md shrink-0"
                        />
                        <div className="space-y-2 text-center sm:text-left flex-1">
                            <Link
                                href="/categories"
                                className="inline-flex items-center gap-1 text-xs font-bold text-[#7C3AED] hover:underline"
                            >
                                <ArrowLeft className="w-3.5 h-3.5" />
                                All Categories
                            </Link>
                            <h1 className="text-3xl font-extrabold text-[#211533]">{category.name}</h1>
                            <p className="text-sm text-[#746783] max-w-2xl">{category.description}</p>
                            <div className="flex items-center justify-center sm:justify-start gap-4 pt-1 text-xs font-semibold">
                                <span className="flex items-center gap-1.5 text-[#7C3AED]">
                                    <Eye className="w-4 h-4" />
                                    {category.total_viewers?.toLocaleString() || 0} Viewers
                                </span>
                                <span className="flex items-center gap-1.5 text-[#16A34A]">
                                    <Radio className="w-4 h-4" />
                                    {category.live_channels_count || 0} Channels Live
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Active Streams */}
                    <section className="space-y-4">
                        <h2 className="text-xl font-extrabold text-[#211533]">Live Channels in {category.name}</h2>

                        {streams.data.length === 0 ? (
                            <div className="bg-white rounded-2xl border border-[#E9DDFB] p-8 text-center text-[#746783]">
                                <Radio className="w-8 h-8 text-[#C084FC] mx-auto mb-2" />
                                <p className="font-bold text-sm text-[#211533]">No channels currently streaming {category.name}</p>
                                <p className="text-xs">Be the first to broadcast in this category from your Streamer Studio!</p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                                {streams.data.map((stream) => (
                                    <StreamCard key={stream.id} stream={stream} />
                                ))}
                            </div>
                        )}
                    </section>
                </main>
            </div>

            <Footer />
        </div>
    );
}
