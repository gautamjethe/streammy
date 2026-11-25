import React, { useState } from 'react';
import { Link, usePage, router } from '@inertiajs/react';
import { PageProps } from '@/types';
import {
    Search,
    Tv,
    Radio,
    Compass,
    Grid,
    Shield,
    Video,
    LogOut,
    User as UserIcon,
    Settings,
    ChevronDown,
    Menu,
    X,
} from 'lucide-react';

interface NavbarProps {
    onToggleSidebar?: () => void;
}

export default function Navbar({ onToggleSidebar }: NavbarProps) {
    const { auth, appName } = usePage<PageProps>().props;
    const [searchQuery, setSearchQuery] = useState('');
    const [userDropdownOpen, setUserDropdownOpen] = useState(false);
    const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault();
        if (searchQuery.trim()) {
            router.get(route('browse'), { q: searchQuery });
        }
    };

    return (
        <header className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur-md border-b border-[#E9DDFB]">
            <div className="flex items-center justify-between h-16 px-4 md:px-6">
                {/* Left: Brand and Navigation */}
                <div className="flex items-center gap-4 lg:gap-6">
                    {onToggleSidebar && (
                        <button
                            onClick={onToggleSidebar}
                            className="p-2 rounded-lg text-[#746783] hover:text-[#7C3AED] hover:bg-[#F5F0FF] transition"
                            aria-label="Toggle navigation"
                        >
                            <Menu className="w-5 h-5" />
                        </button>
                    )}

                    <Link href="/" className="flex items-center gap-2 group">
                        <div className="w-9 h-9 rounded-xl bg-gradient-primary flex items-center justify-center text-white shadow-md shadow-[#7C3AED]/20 group-hover:scale-105 transition-transform">
                            <Radio className="w-5 h-5 animate-pulse" />
                        </div>
                        <span className="font-extrabold text-xl tracking-tight bg-gradient-to-r from-[#7C3AED] via-[#9333EA] to-[#C026D3] bg-clip-text text-transparent">
                            {appName || 'StreamPulse'}
                        </span>
                    </Link>

                    <nav className="hidden md:flex items-center gap-1 font-medium text-sm">
                        <Link
                            href="/browse"
                            className="px-3 py-2 rounded-lg text-[#746783] hover:text-[#7C3AED] hover:bg-[#F5F0FF] transition flex items-center gap-1.5"
                        >
                            <Compass className="w-4 h-4" />
                            Browse
                        </Link>
                        <Link
                            href="/categories"
                            className="px-3 py-2 rounded-lg text-[#746783] hover:text-[#7C3AED] hover:bg-[#F5F0FF] transition flex items-center gap-1.5"
                        >
                            <Grid className="w-4 h-4" />
                            Categories
                        </Link>
                    </nav>
                </div>

                {/* Middle: Search Bar */}
                <div className="hidden sm:flex items-center flex-1 max-w-md mx-6">
                    <form onSubmit={handleSearch} className="w-full relative">
                        <input
                            type="text"
                            placeholder="Search channels, games, creators..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full pl-10 pr-4 py-2 text-sm bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#7C3AED] focus:border-transparent transition"
                        />
                        <Search className="w-4 h-4 text-[#9B91A7] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    </form>
                </div>

                {/* Right: Auth & User Actions */}
                <div className="flex items-center gap-3">
                    <button
                        onClick={() => setMobileSearchOpen(!mobileSearchOpen)}
                        className="sm:hidden p-2 rounded-lg text-[#746783] hover:bg-[#F5F0FF]"
                    >
                        <Search className="w-5 h-5" />
                    </button>

                    {auth.user ? (
                        <div className="relative">
                            <button
                                onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                                className="flex items-center gap-2 p-1.5 rounded-xl hover:bg-[#F5F0FF] transition border border-transparent hover:border-[#E9DDFB]"
                            >
                                <img
                                    src={auth.user.avatar_url || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&auto=format&fit=crop&q=80'}
                                    alt={auth.user.name}
                                    className="w-8 h-8 rounded-full object-cover ring-2 ring-[#7C3AED]/30"
                                />
                                <span className="hidden lg:block text-sm font-semibold text-[#211533]">
                                    {auth.user.name}
                                </span>
                                <ChevronDown className="w-4 h-4 text-[#9B91A7]" />
                            </button>

                            {/* Dropdown Menu */}
                            {userDropdownOpen && (
                                <div
                                    className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-[#E9DDFB] py-2 z-50 animate-in fade-in zoom-in-95 duration-150"
                                    onClick={() => setUserDropdownOpen(false)}
                                >
                                    <div className="px-4 py-2.5 border-b border-[#F5F0FF]">
                                        <p className="text-sm font-bold text-[#211533]">{auth.user.name}</p>
                                        <p className="text-xs text-[#746783]">@{auth.user.username}</p>
                                        <span className="inline-block mt-1 px-2 py-0.5 text-[10px] font-bold rounded-full bg-[#EDE3FF] text-[#7C3AED] uppercase">
                                            {auth.user.role.replace('_', ' ')}
                                        </span>
                                    </div>

                                    <div className="py-1">
                                        <Link
                                            href={`/channel/${auth.user.username}`}
                                            className="flex items-center gap-2 px-4 py-2 text-sm text-[#746783] hover:text-[#7C3AED] hover:bg-[#F5F0FF] transition"
                                        >
                                            <Tv className="w-4 h-4" />
                                            My Channel
                                        </Link>

                                        <Link
                                            href="/dashboard"
                                            className="flex items-center gap-2 px-4 py-2 text-sm text-[#746783] hover:text-[#7C3AED] hover:bg-[#F5F0FF] transition"
                                        >
                                            <Video className="w-4 h-4" />
                                            Streamer Dashboard
                                        </Link>

                                        {(auth.user.role === 'admin' || auth.user.role === 'super_admin') && (
                                            <Link
                                                href="/admin"
                                                className="flex items-center gap-2 px-4 py-2 text-sm text-[#7C3AED] font-semibold hover:bg-[#F5F0FF] transition"
                                            >
                                                <Shield className="w-4 h-4" />
                                                Admin Panel
                                            </Link>
                                        )}

                                        <Link
                                            href="/profile"
                                            className="flex items-center gap-2 px-4 py-2 text-sm text-[#746783] hover:text-[#7C3AED] hover:bg-[#F5F0FF] transition"
                                        >
                                            <Settings className="w-4 h-4" />
                                            Account Settings
                                        </Link>
                                    </div>

                                    <div className="border-t border-[#F5F0FF] pt-1">
                                        <button
                                            onClick={() => router.post('/logout')}
                                            className="w-full text-left flex items-center gap-2 px-4 py-2 text-sm text-[#EF4444] hover:bg-[#F5F0FF] transition"
                                        >
                                            <LogOut className="w-4 h-4" />
                                            Sign Out
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="flex items-center gap-2">
                            <Link
                                href="/login"
                                className="px-4 py-2 text-sm font-semibold text-[#7C3AED] hover:bg-[#F5F0FF] rounded-xl transition"
                            >
                                Log In
                            </Link>
                            <Link
                                href="/register"
                                className="px-4 py-2 text-sm font-semibold text-white bg-gradient-primary rounded-xl shadow-md shadow-[#7C3AED]/25 hover:opacity-95 transition"
                            >
                                Sign Up
                            </Link>
                        </div>
                    )}
                </div>
            </div>

            {/* Mobile Search Expandable */}
            {mobileSearchOpen && (
                <div className="sm:hidden px-4 pb-3 pt-1 border-t border-[#E9DDFB]">
                    <form onSubmit={handleSearch} className="relative">
                        <input
                            type="text"
                            placeholder="Search channels..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full pl-10 pr-4 py-2 text-sm bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#7C3AED]"
                        />
                        <Search className="w-4 h-4 text-[#9B91A7] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    </form>
                </div>
            )}
        </header>
    );
}
