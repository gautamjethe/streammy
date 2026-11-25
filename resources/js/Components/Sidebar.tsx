import React from 'react';
import { Link } from '@inertiajs/react';
import { Radio, Heart, Compass, Grid, Sparkles } from 'lucide-react';

interface RecommendedChannel {
    id: number;
    name: string;
    username: string;
    avatar_url: string;
    game: string;
    viewers: number;
    is_live: boolean;
}

const mockRecommended: RecommendedChannel[] = [
    {
        id: 1,
        name: 'Kairos',
        username: 'kairos',
        avatar_url: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&auto=format&fit=crop&q=80',
        game: 'Valorant',
        viewers: 4820,
        is_live: true,
    },
    {
        id: 2,
        name: 'Nova_Codes',
        username: 'novacodes',
        avatar_url: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=100&auto=format&fit=crop&q=80',
        game: 'Software & Dev',
        viewers: 2130,
        is_live: true,
    },
    {
        id: 3,
        name: 'Aria Beats',
        username: 'ariabeats',
        avatar_url: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100&auto=format&fit=crop&q=80',
        game: 'Music & Beats',
        viewers: 1450,
        is_live: true,
    },
    {
        id: 4,
        name: 'ValkyriePrime',
        username: 'valkyrieprime',
        avatar_url: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=100&auto=format&fit=crop&q=80',
        game: 'League of Legends',
        viewers: 3890,
        is_live: true,
    },
];

interface SidebarProps {
    collapsed?: boolean;
}

export default function Sidebar({ collapsed = false }: SidebarProps) {
    return (
        <aside
            className={`bg-white border-r border-[#E9DDFB] transition-all duration-300 flex flex-col shrink-0 ${
                collapsed ? 'w-16' : 'w-60'
            }`}
        >
            <div className="p-4 flex-1 overflow-y-auto space-y-6">
                {/* Main Navigation Links */}
                <div className="space-y-1">
                    <Link
                        href="/browse"
                        className="flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium text-sm text-[#746783] hover:text-[#7C3AED] hover:bg-[#F5F0FF] transition"
                        title="Browse All Streams"
                    >
                        <Compass className="w-5 h-5 shrink-0 text-[#7C3AED]" />
                        {!collapsed && <span>Browse</span>}
                    </Link>
                    <Link
                        href="/categories"
                        className="flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium text-sm text-[#746783] hover:text-[#7C3AED] hover:bg-[#F5F0FF] transition"
                        title="Categories"
                    >
                        <Grid className="w-5 h-5 shrink-0 text-[#9333EA]" />
                        {!collapsed && <span>Categories</span>}
                    </Link>
                </div>

                {/* Recommended Channels */}
                <div>
                    {!collapsed && (
                        <div className="flex items-center justify-between px-3 mb-2">
                            <span className="text-xs font-bold text-[#9B91A7] uppercase tracking-wider">
                                Recommended Channels
                            </span>
                        </div>
                    )}
                    <div className="space-y-1">
                        {mockRecommended.map((channel) => (
                            <Link
                                key={channel.id}
                                href={`/watch/${channel.username}`}
                                className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-[#F5F0FF] transition group"
                                title={`${channel.name} - ${channel.game}`}
                            >
                                <div className="relative shrink-0">
                                    <img
                                        src={channel.avatar_url}
                                        alt={channel.name}
                                        className="w-8 h-8 rounded-full object-cover ring-2 ring-[#E9DDFB] group-hover:ring-[#7C3AED] transition"
                                    />
                                    {channel.is_live && (
                                        <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-[#EF4444] rounded-full ring-2 ring-white" />
                                    )}
                                </div>
                                {!collapsed && (
                                    <div className="flex-1 min-w-0 flex items-center justify-between">
                                        <div className="truncate">
                                            <p className="text-sm font-semibold text-[#211533] truncate group-hover:text-[#7C3AED]">
                                                {channel.name}
                                            </p>
                                            <p className="text-xs text-[#9B91A7] truncate">{channel.game}</p>
                                        </div>
                                        <div className="flex items-center gap-1.5 text-xs font-medium text-[#746783] shrink-0 ml-2">
                                            <span className="w-1.5 h-1.5 rounded-full bg-[#EF4444]" />
                                            <span>{(channel.viewers / 1000).toFixed(1)}k</span>
                                        </div>
                                    </div>
                                )}
                            </Link>
                        ))}
                    </div>
                </div>

                {/* Go Live Banner Callout */}
                {!collapsed && (
                    <div className="p-4 rounded-2xl bg-gradient-to-br from-[#F5F0FF] to-[#EDE3FF] border border-[#E9DDFB]">
                        <div className="flex items-center gap-2 text-[#7C3AED] font-bold text-sm mb-1">
                            <Sparkles className="w-4 h-4" />
                            <span>Start Streaming</span>
                        </div>
                        <p className="text-xs text-[#746783] mb-3">
                            Stream in full 1080p, 720p, 480p and 360p with zero hassle.
                        </p>
                        <Link
                            href="/dashboard/create-stream"
                            className="block text-center w-full py-2 px-3 text-xs font-bold text-white bg-gradient-primary rounded-xl shadow-md shadow-[#7C3AED]/20 hover:opacity-95 transition"
                        >
                            Go Live Now
                        </Link>
                    </div>
                )}
            </div>
        </aside>
    );
}
