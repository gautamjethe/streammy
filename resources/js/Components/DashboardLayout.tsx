import React, { useState } from 'react';
import { Link, usePage } from '@inertiajs/react';
import { PageProps } from '@/types';
import FlashMessage from '@/Components/FlashMessage';
import UserMenu from '@/Components/UserMenu';
import { Menu, X } from 'lucide-react';

interface DashboardLayoutProps {
    children: React.ReactNode;
    title?: string;
}

type NavItem = { name: string; href: string; also?: string[] };

const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
    {
        label: 'Stream',
        items: [
            { name: 'Overview', href: '/dashboard' },
            { name: 'Go live', href: '/dashboard/create-stream' },
            { name: 'My streams', href: '/dashboard/streams' },
            { name: 'Schedule', href: '/dashboard/schedule' },
            { name: 'Stream settings', href: '/dashboard/settings' },
        ],
    },
    {
        label: 'Content',
        items: [
            { name: 'Recordings', href: '/dashboard/recordings' },
            { name: 'Analytics', href: '/dashboard/analytics', also: ['/dashboard/analytics/'] },
        ],
    },
    {
        label: 'Community',
        items: [
            { name: 'Chat & moderators', href: '/dashboard/chat' },
            { name: 'Chat emotes', href: '/dashboard/emotes' },
            { name: 'Channel points', href: '/dashboard/channel-points' },
            { name: 'Followers', href: '/dashboard/followers' },
        ],
    },
    {
        label: 'Broadcast tools',
        items: [{ name: 'Overlays & embed', href: '/dashboard/overlays' }],
    },
];

export default function DashboardLayout({ children, title }: DashboardLayoutProps) {
    const { auth } = usePage<PageProps>().props;
    const [mobileOpen, setMobileOpen] = useState(false);
    const channel = auth.user?.channel;
    const currentPath = typeof window !== 'undefined' ? window.location.pathname : '';
    const isActive = (item: NavItem) => currentPath === item.href || (item.also ?? []).some((p) => currentPath.startsWith(p));
    const currentName = NAV_GROUPS.flatMap((g) => g.items).find(isActive)?.name ?? 'Creator Studio';
    const channelHref = channel?.is_live && channel.current_stream?.unique_id
        ? `/stream/${channel.current_stream.unique_id}`
        : `/channel/${channel?.slug || auth.user?.username}`;

    const nav = (
        <nav aria-label="Creator Studio" className="flex flex-col gap-[18px]">
            {NAV_GROUPS.map((g) => (
                <div key={g.label} className="flex flex-col gap-0.5">
                    <p className="mx-3 mb-1.5 text-[11px] font-bold tracking-[0.08em] uppercase text-[#8A91A3]">{g.label}</p>
                    {g.items.map((item) => {
                        const active = isActive(item);
                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                onClick={() => setMobileOpen(false)}
                                aria-current={active ? 'page' : undefined}
                                className={`flex items-center gap-2.5 h-[38px] px-3 rounded-lg text-[13px] font-semibold transition ${
                                    active ? 'bg-[#1C1F28] text-[#ECEEF3]' : 'text-[#9AA1B2] hover:text-[#ECEEF3] hover:bg-[#14161D]'
                                }`}
                            >
                                <span className={`w-1.5 h-1.5 rounded-full ${active ? 'bg-[#A78BFA]' : 'bg-[#2A2F3C]'}`} />
                                {item.name}
                            </Link>
                        );
                    })}
                </div>
            ))}
        </nav>
    );

    return (
        <div className="min-h-screen bg-[#0A0B0F] text-[#ECEEF3] text-sm flex flex-col font-sans">
            {/* Creator Studio header */}
            <header className="sticky top-0 z-40 h-16 flex items-center gap-4 px-4 sm:px-6 border-b border-[#1C1F28] bg-[#0D0F14]">
                <button
                    type="button"
                    onClick={() => setMobileOpen(true)}
                    className="md:hidden w-10 h-10 -ml-1 rounded-[10px] flex items-center justify-center text-[#C9CDD8] hover:bg-[#181B23]"
                    aria-label="Open dashboard menu"
                >
                    <Menu className="w-5 h-5" />
                </button>
                <Link href="/" className="flex items-center gap-2.5 text-[#ECEEF3] hover:text-[#ECEEF3] font-extrabold text-[17px] tracking-[-0.02em]">
                    <span className="w-[30px] h-[30px] rounded-lg bg-[#7C3AED] flex items-center justify-center">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M7 4v16l13-8z" /></svg>
                    </span>
                    <span className="hidden sm:inline">StreamVerse</span>
                </Link>
                <span className="text-[13px] text-[#8A91A3] border-l border-[#232733] pl-4">
                    <span className="hidden md:inline">Creator Studio</span>
                    <span className="md:hidden">{currentName}</span>
                </span>
                <div className="ml-auto flex items-center gap-2">
                    <Link
                        href={channelHref}
                        className="h-[38px] px-3.5 rounded-[10px] border border-[#2A2F3C] text-[#ECEEF3] font-semibold flex items-center gap-2 hover:bg-[#181B23] transition"
                    >
                        {channel?.is_live && <span className="w-2 h-2 rounded-full bg-[#EF4444]" />}
                        View channel
                    </Link>
                    <UserMenu />
                </div>
            </header>

            <FlashMessage />

            <div className="flex-1 flex">
                {/* Desktop sidebar */}
                <aside className="hidden md:block w-[256px] shrink-0 border-r border-[#1C1F28]">
                    <div className="sticky top-16 max-h-[calc(100vh-4rem)] overflow-y-auto px-3 py-5">{nav}</div>
                </aside>

                {/* Mobile drawer */}
                {mobileOpen && (
                    <div className="md:hidden fixed inset-0 z-50">
                        <div className="absolute inset-0 bg-black/60" onClick={() => setMobileOpen(false)} />
                        <aside className="absolute inset-y-0 left-0 w-[272px] max-w-[85vw] bg-[#0D0F14] border-r border-[#1C1F28] overflow-y-auto px-3 py-4">
                            <div className="flex items-center justify-between px-3 mb-4">
                                <span className="text-[13px] font-semibold text-[#ECEEF3]">Creator Studio</span>
                                <button type="button" onClick={() => setMobileOpen(false)} className="p-1 text-[#8A91A3] hover:text-[#ECEEF3]" aria-label="Close menu">
                                    <X className="w-5 h-5" />
                                </button>
                            </div>
                            {nav}
                        </aside>
                    </div>
                )}

                <main className="flex-1 min-w-0 px-4 sm:px-8 pt-7 pb-12">
                    {title ? (
                        <div className="max-w-[1120px] mx-auto">
                            <h1 className="text-[26px] font-extrabold tracking-[-0.02em] text-[#ECEEF3] mb-6">{title}</h1>
                            {children}
                        </div>
                    ) : (
                        children
                    )}
                </main>
            </div>
        </div>
    );
}
