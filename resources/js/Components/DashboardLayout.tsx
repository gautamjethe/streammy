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

    const navGroups: { label: string; items: { name: string; href: string; icon: typeof LayoutDashboard; external?: boolean }[] }[] = [
        {
            label: 'Stream',
            items: [
                { name: 'Overview', href: '/dashboard', icon: LayoutDashboard },
                { name: 'My Streams', href: '/dashboard/streams', icon: Radio },
                { name: 'Create Stream', href: '/dashboard/create-stream', icon: Video },
                { name: 'Weekly Schedule', href: '/dashboard/schedule', icon: Calendar },
                { name: 'Stream Settings', href: '/dashboard/settings', icon: Sliders },
            ],
        },
        {
            label: 'Content',
            items: [
                { name: 'Recordings / VOD', href: '/dashboard/recordings', icon: Film },
                { name: 'Analytics', href: '/dashboard/analytics', icon: BarChart3 },
            ],
        },
        {
            label: 'Community',
            items: [
                { name: 'Followers', href: '/dashboard/followers', icon: Users },
                { name: 'Chat & Moderators', href: '/dashboard/chat', icon: Shield },
                { name: 'Channel Points', href: '/dashboard/channel-points', icon: Sparkles },
                { name: 'Chat Emotes', href: '/dashboard/emotes', icon: Smile },
            ],
        },
        {
            label: 'Broadcast tools',
            items: [
                { name: 'Overlays & Embed', href: '/dashboard/overlays', icon: MonitorPlay },
            ],
        },
        {
            label: 'Account',
            items: [
                { name: 'My Channel', href: `/channel/${channel?.slug || auth.user?.username}`, icon: Tv, external: true },
                { name: 'Account Settings', href: '/profile', icon: Settings },
            ],
        },
    ];
    const navItems = navGroups.flatMap((g) => g.items);

    const currentPath = window.location.pathname;

    return (
        <div className="min-h-screen bg-[#0A0B0F] text-[#ECEEF3] flex flex-col font-sans">
            <Navbar />

            {/* Mobile-only bar: opens the dashboard sidebar (hidden on desktop where it is always visible) */}
            <div className="md:hidden sticky top-14 z-30 bg-[#0D0F14]/90 backdrop-blur-md border-b border-[#232733] px-4 py-2">
                <button
                    type="button"
                    onClick={() => setMobileOpen(true)}
                    className="w-full flex items-center gap-3 px-3 py-2 rounded-xl bg-[#181B23] border border-[#232733] text-left active:scale-[0.99] transition"
                    aria-label="Open dashboard menu"
                >
                    <Menu className="w-5 h-5 text-[#A78BFA] shrink-0" />
                    <span className="text-xs font-bold text-[#ECEEF3]">Dashboard Menu</span>
                    <span className="ml-auto text-[11px] font-semibold text-[#9AA1B2] truncate">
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
                    className={`fixed inset-y-0 left-0 z-50 w-64 max-w-[85vw] overflow-y-auto md:overflow-visible bg-[#0D0F14] border-r border-[#232733] p-4 flex flex-col transition-transform duration-300 md:static md:translate-x-0 md:z-0 md:min-h-[calc(100vh-4rem)] shrink-0 ${
                        mobileOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
                    }`}
                >
                    {/* Header in sidebar */}
                    <div className="flex items-center justify-between pb-4 mb-4 border-b border-[#1C1F28]">
                        <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-lg bg-[#7C3AED] flex items-center justify-center text-white">
                                <Radio className="w-4 h-4" />
                            </div>
                            <div>
                                <h3 className="font-semibold text-sm text-[#ECEEF3]">Creator Studio</h3>
                                <p className="text-[11px] text-[#9AA1B2]">@{auth.user?.username}</p>
                            </div>
                        </div>
                        <button
                            onClick={() => setMobileOpen(false)}
                            className="md:hidden p-1 text-[#8A91A3] hover:text-[#ECEEF3]"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    {/* Live Broadcast Status Widget */}
                    <div className="p-3 mb-4 rounded-lg bg-[#12141A] border border-[#232733] flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <span
                                className={`w-2.5 h-2.5 rounded-full ${
                                    channel?.is_live ? 'bg-[#DC2626] animate-pulse' : 'bg-[#4B5162]'
                                }`}
                            />
                            <span className="text-xs font-bold text-[#ECEEF3]">
                                {channel?.is_live ? 'Live now' : 'Offline'}
                            </span>
                        </div>
                        <Link
                            href="/dashboard/create-stream"
                            className="text-[11px] font-bold text-[#A78BFA] hover:underline"
                        >
                            Configure
                        </Link>
                    </div>

                    {/* Navigation, grouped */}
                    <nav className="flex-1 space-y-5">
                        {navGroups.map((group) => (
                            <div key={group.label}>
                                <p className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#8A91A3]">{group.label}</p>
                                <div className="space-y-0.5">
                                    {group.items.map((item) => {
                                        const Icon = item.icon;
                                        const isActive = currentPath === item.href;
                                        return (
                                            <Link
                                                key={item.name}
                                                href={item.href}
                                                onClick={() => setMobileOpen(false)}
                                                aria-current={isActive ? 'page' : undefined}
                                                className={`relative flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition ${
                                                    isActive
                                                        ? 'bg-[#1C1F28] text-[#ECEEF3] before:absolute before:left-0 before:top-1.5 before:bottom-1.5 before:w-0.5 before:rounded-full before:bg-[#A78BFA]'
                                                        : 'text-[#9AA1B2] hover:text-[#ECEEF3] hover:bg-[#181B23]'
                                                }`}
                                            >
                                                <span className="flex items-center gap-3">
                                                    <Icon className={`w-4 h-4 ${isActive ? 'text-[#A78BFA]' : ''}`} />
                                                    <span>{item.name}</span>
                                                </span>
                                                {item.external && <ExternalLink className="w-3.5 h-3.5 opacity-60" />}
                                            </Link>
                                        );
                                    })}
                                </div>
                            </div>
                        ))}
                    </nav>

                    {/* Quick Live Preview Pill */}
                    {channel?.slug && (
                        <div className="pt-4 mt-4 border-t border-[#1C1F28]">
                            <Link
                                href={channel.current_stream?.unique_id ? `/stream/${channel.current_stream.unique_id}` : `/stream/${channel.slug}`}
                                className="block w-full py-2 px-3 text-center text-sm font-semibold text-[#ECEEF3] bg-[#181B23] border border-[#2A2F3C] rounded-lg hover:bg-[#1C1F28] transition"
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
                            <h1 className="text-2xl font-semibold tracking-tight text-[#ECEEF3]">{title}</h1>
                        </div>
                    )}
                    {children}
                </main>
            </div>
        </div>
    );
}
