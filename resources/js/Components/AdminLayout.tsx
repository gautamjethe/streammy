import React, { useState } from 'react';
import { Link, usePage } from '@inertiajs/react';
import { PageProps } from '@/types';
import FlashMessage from '@/Components/FlashMessage';
import {
    Shield,
    Users,
    Radio,
    Grid,
    Film,
    Flag,
    Settings,
    Server,
    Megaphone,
    ArrowLeft,
    LogOut,
    Menu,
    X,
} from 'lucide-react';

interface AdminLayoutProps {
    children: React.ReactNode;
    title?: string;
}

export default function AdminLayout({ children, title }: AdminLayoutProps) {
    const { auth } = usePage<PageProps>().props;
    const [mobileOpen, setMobileOpen] = useState(false);

    const navItems = [
        { name: 'Dashboard Overview', href: '/admin', icon: Shield },
        { name: 'User Management', href: '/admin/users', icon: Users },
        { name: 'Live Streams', href: '/admin/streams', icon: Radio },
        { name: 'Categories', href: '/admin/categories', icon: Grid },
        { name: 'VOD Recordings', href: '/admin/recordings', icon: Film },
        { name: 'Reports & Moderation', href: '/admin/reports', icon: Flag },
        { name: 'Platform Settings', href: '/admin/settings', icon: Settings },
        { name: 'Advertisements', href: '/admin/ads', icon: Megaphone },
        { name: 'Infrastructure Health', href: '/admin/infrastructure', icon: Server },
    ];

    const currentPath = window.location.pathname;

    return (
        <div className="min-h-screen bg-[#0A0B0F] text-[#ECEEF3] flex flex-col font-sans">
            <FlashMessage />

            <div className="flex-1 flex relative">
                {/* Mobile Drawer Backdrop Overlay */}
                {mobileOpen && (
                    <div
                        className="fixed inset-0 bg-black/60 z-40 md:hidden backdrop-blur-sm transition-opacity"
                        onClick={() => setMobileOpen(false)}
                    />
                )}

                {/* Admin Sidebar with Dark-Purple / Lavender Accent Styling */}
                <aside
                    className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#0D0F14] border-r border-[#232733] text-[#ECEEF3] p-4 flex flex-col transition-transform duration-300 md:static md:translate-x-0 md:z-0 md:min-h-screen shrink-0 ${
                        mobileOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
                    }`}
                >
                    {/* Header */}
                    <div className="flex items-center justify-between pb-4 mb-4 border-b border-[#1C1F28]">
                        <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-lg bg-[#7C3AED] flex items-center justify-center text-white">
                                <Shield className="w-4 h-4" />
                            </div>
                            <div>
                                <h3 className="font-semibold text-sm text-[#ECEEF3]">Admin Console</h3>
                                <p className="text-[11px] text-[#8A91A3]">Super Admin Mode</p>
                            </div>
                        </div>
                        <button
                            onClick={() => setMobileOpen(false)}
                            className="md:hidden p-1 text-[#8A91A3] hover:text-[#ECEEF3]"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    {/* Navigation */}
                    <nav className="flex-1 space-y-0.5">
                        {navItems.map((item) => {
                            const Icon = item.icon;
                            const isActive = currentPath === item.href;

                            return (
                                <Link
                                    key={item.name}
                                    href={item.href}
                                    className={`relative flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition ${
                                        isActive
                                            ? 'bg-[#1C1F28] text-[#ECEEF3] before:absolute before:left-0 before:top-1.5 before:bottom-1.5 before:w-0.5 before:rounded-full before:bg-[#A78BFA]'
                                            : 'text-[#9AA1B2] hover:text-[#ECEEF3] hover:bg-[#181B23]'
                                    }`}
                                >
                                    <Icon className="w-4 h-4" />
                                    <span>{item.name}</span>
                                </Link>
                            );
                        })}
                    </nav>

                    {/* Bottom Actions: Return to Public Site */}
                    <div className="pt-4 border-t border-[#1C1F28] space-y-2">
                        <Link
                            href="/"
                            className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-[#9AA1B2] hover:text-[#ECEEF3] hover:bg-[#181B23] rounded-lg transition"
                        >
                            <ArrowLeft className="w-4 h-4" />
                            <span>Return to Platform</span>
                        </Link>
                    </div>
                </aside>

                {/* Main Content Area */}
                <div className="flex-1 flex flex-col min-w-0">
                    {/* Top Bar for Admin */}
                    <header className="h-16 bg-[#0D0F14] border-b border-[#232733] px-4 md:px-8 flex items-center justify-between">
                        <button
                            onClick={() => setMobileOpen(!mobileOpen)}
                            className="md:hidden p-2 text-[#9AA1B2] hover:text-[#A78BFA]"
                        >
                            <Menu className="w-5 h-5" />
                        </button>

                        <div className="flex items-center gap-2">
                            <span className="w-2.5 h-2.5 rounded-full bg-[#16A34A]" />
                            <span className="text-xs font-bold text-[#9AA1B2] uppercase tracking-wider">
                                Platform Status: Operational
                            </span>
                        </div>

                        <div className="flex items-center gap-3">
                            <span className="text-sm font-bold text-[#ECEEF3]">
                                {auth.user?.name}
                            </span>
                            <span className="px-2 py-0.5 text-[10px] font-bold rounded-md bg-[#2A2140] text-[#A78BFA] uppercase">
                                {auth.user?.role}
                            </span>
                        </div>
                    </header>

                    <main className="flex-1 p-4 md:p-8 max-w-7xl mx-auto w-full">
                        {title && (
                            <div className="mb-6">
                                <h1 className="text-2xl md:text-3xl font-bold text-[#ECEEF3]">{title}</h1>
                            </div>
                        )}
                        {children}
                    </main>
                </div>
            </div>
        </div>
    );
}
