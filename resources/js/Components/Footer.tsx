import React from 'react';
import { Link } from '@inertiajs/react';
import { Radio, Heart, Shield, Terminal, Globe, Video, Code } from 'lucide-react';

export default function Footer() {
    return (
        <footer className="bg-[#12141A] border-t border-[#232733] mt-auto">
            <div className="w-full max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-12 py-10">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
                    {/* Brand */}
                    <div className="space-y-3">
                        <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-lg bg-[#7C3AED] flex items-center justify-center text-white">
                                <svg className="w-4 h-4 fill-white ml-0.5" viewBox="0 0 24 24">
                                    <path d="M5 3l14 9-14 9V3z" />
                                </svg>
                            </div>
                            <span className="font-bold text-lg text-[#ECEEF3]">
                                StreamVerse
                            </span>
                        </div>
                        <p className="text-sm text-[#9AA1B2]">
                            Next-generation live streaming platform powered by MediaMTX, Laravel, and React.
                        </p>
                        <div className="flex items-center gap-3 text-[#9AA1B2]">
                            <a href="#" className="hover:text-[#A78BFA] transition"><Globe className="w-4 h-4" /></a>
                            <a href="#" className="hover:text-[#A78BFA] transition"><Video className="w-4 h-4" /></a>
                            <a href="#" className="hover:text-[#A78BFA] transition"><Code className="w-4 h-4" /></a>
                        </div>
                    </div>

                    {/* Discover */}
                    <div>
                        <h4 className="font-bold text-sm text-[#ECEEF3] uppercase tracking-wider mb-3">Discover</h4>
                        <ul className="space-y-2 text-sm text-[#9AA1B2]">
                            <li><Link href="/browse" className="hover:text-[#A78BFA] transition">Browse Live</Link></li>
                            <li><Link href="/categories" className="hover:text-[#A78BFA] transition">All Categories</Link></li>
                            <li><Link href="/browse?sort=viewers" className="hover:text-[#A78BFA] transition">Top Channels</Link></li>
                        </ul>
                    </div>

                    {/* Streamers */}
                    <div>
                        <h4 className="font-bold text-sm text-[#ECEEF3] uppercase tracking-wider mb-3">Broadcasting</h4>
                        <ul className="space-y-2 text-sm text-[#9AA1B2]">
                            <li><Link href="/dashboard" className="hover:text-[#A78BFA] transition">Streamer Dashboard</Link></li>
                            <li><Link href="/dashboard/settings" className="hover:text-[#A78BFA] transition">OBS Setup Guide</Link></li>
                            <li><Link href="/dashboard/recordings" className="hover:text-[#A78BFA] transition">Past Broadcasts (VOD)</Link></li>
                        </ul>
                    </div>

                    {/* Architecture */}
                    <div>
                        <h4 className="font-bold text-sm text-[#ECEEF3] uppercase tracking-wider mb-3">Streaming Engine</h4>
                        <div className="p-3 rounded-xl bg-[#0D0F14] border border-[#232733] space-y-1.5 text-xs text-[#9AA1B2]">
                            <div className="flex items-center justify-between">
                                <span>MediaMTX Ingest</span>
                                <span className="font-bold text-[#4ADE80]">RTMP :1935</span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span>Playback Engine</span>
                                <span className="font-bold text-[#A78BFA]">HLS Multi-Res</span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span>VOD Recording</span>
                                <span className="font-bold text-[#ECEEF3]">1080p fMP4</span>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="border-t border-[#1C1F28] mt-8 pt-6 flex flex-col sm:flex-row items-center justify-between text-xs text-[#8A91A3] gap-2">
                    <p>© 2026 StreamVerse Live. All rights reserved.</p>
                    <p className="flex items-center gap-1">
                        Engineered with <Heart className="w-3.5 h-3.5 text-[#F87171] fill-[#F87171]" /> for high-performance live creators.
                    </p>
                </div>
            </div>
        </footer>
    );
}
