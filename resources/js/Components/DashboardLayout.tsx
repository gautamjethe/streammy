import React, { useState } from 'react';
import { Link, usePage } from '@inertiajs/react';
import { PageProps } from '@/types';
import Navbar from '@/Components/Navbar';
import FlashMessage from '@/Components/FlashMessage';
import {
    LayoutDashboard,
    Tv,
    Video,
    Sliders,
    Film,
    Users,
    Shield,
    Settings,
    Radio,
    Menu,
    X,
    ExternalLink,
    Calendar,
    BarChart3,
    Sparkles,
    Smile,
    MonitorPlay,
} from 'lucide-react';

interface DashboardLayoutProps {
    children: React.ReactNode;
    title?: string;
}

export default function DashboardLayout({ children, title }: DashboardLayoutProps) {
    const { auth } = usePage<PageProps>().props;
    const [mobileOpen, setMobileOpen] = useState(false);
    const channel = auth.user?.channel;

    const navItems = [
        { name: 'Overview', href: '/dashboard', icon: LayoutDashboard },
        { name: 'My Streams', href: '/dashboard/streams', icon: Radio },
        { name: 'Create Stream', href: '/dashboard/create-stream', icon: Video },
        { name: 'Weekly Schedule', href: '/dashboard/schedule', icon: Calendar },
        { name: 'Recordings / VOD', href: '/dashboard/recordings', icon: Film },
        { name: 'Analytics', href: '/dashboard/analytics', icon: BarChart3 },
        { name: 'Channel Points', href: '/dashboard/channel-points', icon: Sparkles },
        { name: 'Chat Emotes', href: '/dashboard/emotes', icon: Smile },
        { name: 'Overlays & Embed', href: '/dashboard/overlays', icon: MonitorPlay },
        { name: 'Stream Settings', href: '/dashboard/settings', icon: Sliders },
        { name: 'Followers', href: '/dashboard/followers', icon: Users },
        { name: 'Chat & Moderators', href: '/dashboard/chat', icon: Shield },
        { name: 'My Channel', href: `/channel/${channel?.slug || auth.user?.username}`, icon: Tv, external: true },
        { name: 'Account Settings', href: '/profile', icon: Settings },
    ];

    const currentPath = window.location.pathname;

    return (
        <div className="min-h-screen bg-[#FAF8FF] text-[#211533] flex flex-col font-sans">
            <Navbar />

            {/* Mobile-only bar: opens the dashboard sidebar (hidden on desktop where it is always visible) */}
            <div className="md:hidden sticky top-14 z-30 bg-white/95 backdrop-blur-md border-b border-[#E9DDFB] px-4 py-2">
                <button
                    type="button"
                    onClick={() => setMobileOpen(true)}
                    className="w-full flex items-center gap-3 px-3 py-2 rounded-xl bg-[#F5F0FF] border border-[#E9DDFB] text-left active:scale-[0.99] transition"
                    aria-label="Open dashboard menu"
                >
                    <Menu className="w-5 h-5 text-[#7C3AED] shrink-0" />
                    <span className="text-xs font-extrabold text-[#211533]">Dashboard Menu</span>
                    <span className="ml-auto text-[11px] font-semibold text-[#746783] truncate">
                        {navItems.find((item) => item.href === currentPath)?.name ?? 'Creator Studio'}
                    </span>
                </button>
            </div>

            <FlashMessage />

            <div className="flex-1 flex relative">
                {/* Mobile Drawer Backdrop Overlay */}
                {mobileOpen && (
                    <div
                        className="fixed inset-0 bg-black/50 z-40 md:hidden backdrop-blur-sm transition-opacity"
                        onClick={() => setMobileOpen(false)}
                    />
                )}

                {/* Streamer Dashboard Sidebar (No header overlap on desktop or mobile) */}
                <aside
                    className={`fixed inset-y-0 left-0 z-50 w-64 max-w-[85vw] overflow-y-auto md:overflow-visible bg-white border-r border-[#E9DDFB] p-4 flex flex-col transition-transform duration-300 md:static md:translate-x-0 md:z-0 md:min-h-[calc(100vh-4rem)] shrink-0 ${
                        mobileOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
                    }`}
                >
                    {/* Header in sidebar */}
                    <div className="flex items-center justify-between pb-4 mb-4 border-b border-[#F5F0FF]">
                        <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-xl bg-gradient-primary flex items-center justify-center text-white">
                                <Radio className="w-4 h-4" />
                            </div>
                            <div>
                                <h3 className="font-extrabold text-sm text-[#211533]">Creator Studio</h3>
                                <p className="text-[11px] text-[#746783]">@{auth.user?.username}</p>
                            </div>
                        </div>
                        <button
                            onClick={() => setMobileOpen(false)}
                            className="md:hidden p-1 text-[#9B91A7] hover:text-[#211533]"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    {/* Live Broadcast Status Widget */}
                    <div className="p-3 mb-4 rounded-xl bg-[#F5F0FF] border border-[#E9DDFB] flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <span
                                className={`w-2.5 h-2.5 rounded-full ${
                                    channel?.is_live ? 'bg-[#EF4444] animate-pulse' : 'bg-[#9B91A7]'
                                }`}
                            />
                            <span className="text-xs font-bold text-[#211533]">
                                {channel?.is_live ? 'Currently LIVE' : 'Offline'}
                            </span>
                        </div>
                        <Link
                            href="/dashboard/create-stream"
                            className="text-[11px] font-bold text-[#7C3AED] hover:underline"
                        >
                            Configure
                        </Link>
                    </div>

                    {/* Navigation Items */}
                    <nav className="flex-1 space-y-1">
                        {navItems.map((item) => {
                            const Icon = item.icon;
                            const isActive = currentPath === item.href;

                            return (
                                <Link
                                    key={item.name}
                                    href={item.href}
                                    onClick={() => setMobileOpen(false)}
                                    className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition ${
                                        isActive
                                            ? 'bg-gradient-primary text-white shadow-md shadow-[#7C3AED]/20'
                                            : 'text-[#746783] hover:text-[#7C3AED] hover:bg-[#F5F0FF]'
                                    }`}
                                >
                                    <div className="flex items-center gap-3">
                                        <Icon className="w-4 h-4" />
                                        <span>{item.name}</span>
                                    </div>
                                    {item.external && <ExternalLink className="w-3.5 h-3.5 opacity-60" />}
                                </Link>
                            );
                        })}
                    </nav>

                    {/* Quick Live Preview Pill */}
                    {channel?.slug && (
                        <div className="pt-4 border-t border-[#F5F0FF]">
                            <Link
                                href={channel.current_stream?.unique_id ? `/stream/${channel.current_stream.unique_id}` : `/stream/${channel.slug}`}
                                className="block w-full py-2 px-3 text-center text-xs font-bold text-[#7C3AED] bg-[#EDE3FF] rounded-xl hover:bg-[#E9DDFB] transition"
                            >
                                View Live Channel
                            </Link>
                        </div>
                    )}
                </aside>

                {/* Main Content Pane */}
                <main className="flex-1 p-4 md:p-8 max-w-7xl mx-auto w-full">
                    {title && (
                        <div className="mb-6">
                            <h1 className="text-2xl md:text-3xl font-extrabold text-[#211533]">{title}</h1>
                        </div>
                    )}
                    {children}
                </main>
            </div>
        </div>
    );
}
