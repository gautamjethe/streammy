import React, { useState, useEffect, useRef } from 'react';
import { Link, usePage, router } from '@inertiajs/react';
import { PageProps } from '@/types';
import {
    Search,
    Home,
    Compass,
    Bell,
    Tv,
    Video,
    Shield,
    Settings,
    LogOut,
    ChevronDown,
    Menu,
    X,
    Eye,
    Gamepad2,
    Check,
    CheckCircle2,
    Radio,
    Clock,
    Sparkles,
    LayoutGrid,
    Heart,
    LogIn,
    UserPlus,
    Hash,
} from 'lucide-react';

interface NotificationItem {
    id: string;
    type: string;
    title: string;
    description: string;
    avatar?: string | null;
    link: string;
    time: string;
    is_live?: boolean;
    unread: boolean;
}

interface SearchSuggestionsData {
    query: string;
    streams: Array<{
        id: number;
        title: string;
        thumbnail_url?: string;
        current_viewers: number;
        is_live: boolean;
        channel?: {
            name: string;
            slug: string;
            avatar_url?: string;
        };
    }>;
    channels: Array<{
        id: number;
        name: string;
        slug: string;
        avatar_url?: string;
        is_live: boolean;
        is_verified?: boolean;
        followers_count: number;
    }>;
    categories: Array<{
        id: number;
        name: string;
        slug: string;
        thumbnail_url?: string;
        live_channels_count?: number;
    }>;
    // Tags on live streams matching the query
    tags?: Array<{ tag: string; count: number }>;
}

export default function Navbar() {
    const { props, url } = usePage<PageProps>();
    const auth = props.auth;
    const [searchQuery, setSearchQuery] = useState('');
    const [suggestions, setSuggestions] = useState<SearchSuggestionsData | null>(null);
    const [isSearching, setIsSearching] = useState(false);
    const [showSuggestions, setShowSuggestions] = useState(false);

    // Notifications state
    const [notificationsOpen, setNotificationsOpen] = useState(false);
    const [notifications, setNotifications] = useState<NotificationItem[]>([]);
    const [unreadCount, setUnreadCount] = useState(3);

    // User dropdown & mobile menu state
    const [userDropdownOpen, setUserDropdownOpen] = useState(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    // On phones the search bar is hidden until the search icon is tapped
    const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

    const searchRef = useRef<HTMLDivElement>(null);
    const searchInputRef = useRef<HTMLInputElement>(null);
    const notifRef = useRef<HTMLDivElement>(null);
    const debounceTimeout = useRef<NodeJS.Timeout | null>(null);

    // Fetch notifications
    useEffect(() => {
        fetch('/api/notifications')
            .then((res) => (res.ok ? res.json() : null))
            .then((data) => {
                if (data && data.notifications) {
                    setNotifications(data.notifications);
                    setUnreadCount(data.unread_count ?? data.notifications.length);
                }
            })
            .catch(() => {});
    }, []);

    // Phones: focus the search field as soon as the search bar opens
    useEffect(() => {
        if (mobileSearchOpen) searchInputRef.current?.focus();
    }, [mobileSearchOpen]);

    // After navigating (search results, a suggestion, a menu link) close the phone search bar and menu
    useEffect(() => {
        setMobileSearchOpen(false);
        setMobileMenuOpen(false);
        setShowSuggestions(false);
    }, [url]);

    // Live search debounced typing handler
    useEffect(() => {
        const query = searchQuery.trim();
        if (debounceTimeout.current) {
            clearTimeout(debounceTimeout.current);
        }

        if (query.length < 1) {
            setSuggestions(null);
            setShowSuggestions(false);
            setIsSearching(false);
            return;
        }

        setIsSearching(true);
        debounceTimeout.current = setTimeout(() => {
            fetch(`/api/search/suggestions?q=${encodeURIComponent(query)}`)
                .then((res) => (res.ok ? res.json() : null))
                .then((data) => {
                    if (data) {
                        setSuggestions(data);
                        setShowSuggestions(true);
                    }
                })
                .catch(() => {})
                .finally(() => setIsSearching(false));
        }, 180);

        return () => {
            if (debounceTimeout.current) clearTimeout(debounceTimeout.current);
        };
    }, [searchQuery]);

    // Close dropdowns on outside click
    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
                setShowSuggestions(false);
            }
            if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
                setNotificationsOpen(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Form submission
    const handleSearchSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setShowSuggestions(false);
        if (searchQuery.trim()) {
            router.get('/browse', { q: searchQuery });
        }
    };

    // Mark notifications read
    const handleMarkAllRead = () => {
        setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
        setUnreadCount(0);
        fetch('/api/notifications/mark-all-read', {
            method: 'POST',
            headers: {
                'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
            },
        }).catch(() => {});
    };

    const handleReadNotification = (id: string) => {
        setNotifications((prev) =>
            prev.map((item) => (item.id === id ? { ...item, unread: false } : item))
        );
        setUnreadCount((c) => Math.max(0, c - 1));
        fetch(`/api/notifications/${id}/read`, {
            method: 'POST',
            headers: {
                'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
            },
        }).catch(() => {});
    };

    const isCurrent = (path: string) => {
        if (path === '/' && url === '/') return true;
        if (path !== '/' && url.startsWith(path)) return true;
        return false;
    };

    return (
        <header className="sticky top-0 z-50 w-full bg-white/95 backdrop-blur-md border-b border-[#E9DDFB]">
            <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-12 flex items-center justify-between h-14 md:h-16 gap-4">
                {/* Left: Brand & Navigation Pills */}
                <div className="flex items-center gap-3 lg:gap-6 shrink-0">
                    {/* Brand Logo */}
                    <Link href="/" className="flex items-center gap-2 group shrink-0">
                        <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#7C3AED] to-[#A855F7] flex items-center justify-center text-white shadow-md shadow-[#7C3AED]/25 group-hover:scale-105 transition-transform">
                            {/* Play Icon */}
                            <svg className="w-4 h-4 fill-white ml-0.5" viewBox="0 0 24 24">
                                <path d="M5 3l14 9-14 9V3z" />
                            </svg>
                        </div>
                        <span className="font-extrabold text-base min-[380px]:text-lg md:text-xl tracking-tight text-[#181126]">
                            StreamVerse
                        </span>
                    </Link>

                    {/* Navigation Pills */}
                    <nav className="hidden md:flex items-center gap-1.5 font-medium text-xs lg:text-sm">
                        {/* Home Pill */}
                        <Link
                            href="/"
                            className={`px-3.5 py-1.5 rounded-full font-semibold flex items-center gap-1.5 transition ${
                                isCurrent('/')
                                    ? 'bg-[#7C3AED] text-white shadow-sm'
                                    : 'text-[#211533] hover:text-[#7C3AED] hover:bg-[#F5F0FF]'
                            }`}
                        >
                            <Home className="w-3.5 h-3.5" />
                            <span>Home</span>
                        </Link>

                        {/* Browse Pill */}
                        <Link
                            href="/browse"
                            className={`px-3.5 py-1.5 rounded-full font-semibold flex items-center gap-1.5 transition ${
                                isCurrent('/browse') && !url.includes('following')
                                    ? 'bg-[#7C3AED] text-white shadow-sm'
                                    : 'text-[#211533] hover:text-[#7C3AED] hover:bg-[#F5F0FF]'
                            }`}
                        >
                            <Compass className={`w-3.5 h-3.5 ${isCurrent('/browse') && !url.includes('following') ? 'text-white' : 'text-[#7C3AED]'}`} />
                            <span>Browse</span>
                        </Link>

                        {/* Categories Link */}
                        <Link
                            href="/categories"
                            className={`px-3.5 py-1.5 rounded-full font-semibold flex items-center gap-1.5 transition ${
                                isCurrent('/categories')
                                    ? 'bg-[#7C3AED] text-white shadow-sm'
                                    : 'text-[#211533] hover:text-[#7C3AED] hover:bg-[#F5F0FF]'
                            }`}
                        >
                            <LayoutGrid className={`w-3.5 h-3.5 ${isCurrent('/categories') ? 'text-white' : 'text-[#7C3AED]'}`} />
                            <span>Categories</span>
                        </Link>

                        {/* Following Link */}
                        <Link
                            href="/following"
                            className={`px-3.5 py-1.5 rounded-full font-semibold flex items-center gap-1.5 transition ${
                                isCurrent('/following') || url.includes('following')
                                    ? 'bg-[#7C3AED] text-white shadow-sm'
                                    : 'text-[#211533] hover:text-[#7C3AED] hover:bg-[#F5F0FF]'
                            }`}
                        >
                            <Heart className={`w-3.5 h-3.5 ${isCurrent('/following') || url.includes('following') ? 'text-white' : 'text-[#7C3AED]'}`} />
                            <span>Following</span>
                        </Link>
                    </nav>
                </div>

                {/* Center: Live Interactive Search Bar */}
                {/* Phones: a full-width row under the top bar, opened with the search icon.
                    sm and up: the usual inline search bar. */}
                <div
                    ref={searchRef}
                    className={`${
                        mobileSearchOpen
                            ? 'absolute left-0 right-0 top-full z-40 bg-white border-b border-[#E9DDFB] px-4 py-3 shadow-md'
                            : 'hidden'
                    } sm:block sm:relative sm:top-auto sm:z-auto sm:flex-1 sm:max-w-md sm:bg-transparent sm:border-0 sm:p-0 sm:shadow-none`}
                >
                    <form onSubmit={handleSearchSubmit} className="relative w-full">
                        <Search className="w-3.5 h-3.5 text-[#9B91A7] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                            ref={searchInputRef}
                            type="text"
                            placeholder="Search streams, games, creators..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            onFocus={() => {
                                if (searchQuery.trim().length > 0) setShowSuggestions(true);
                            }}
                            className="w-full pl-9 pr-8 py-2 text-xs bg-[#F5F0FF] hover:bg-[#EDE3FF]/60 focus:bg-white border border-transparent focus:border-[#C084FC] rounded-full text-[#211533] placeholder-[#9B91A7] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/20 transition shadow-inner"
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                onClick={() => {
                                    setSearchQuery('');
                                    setShowSuggestions(false);
                                }}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9B91A7] hover:text-[#211533]"
                            >
                                <X className="w-3.5 h-3.5" />
                            </button>
                        )}
                    </form>

                    {/* Live Search Suggestions Dropdown */}
                    {showSuggestions && suggestions && (
                        <div className="absolute left-0 right-0 mt-2 bg-white rounded-2xl shadow-2xl border border-[#E9DDFB] overflow-hidden z-50 animate-in fade-in zoom-in-95 duration-150 max-h-[min(480px,55vh)] overflow-y-auto">
                            {/* 1. Live Streams Matches */}
                            {suggestions.streams && suggestions.streams.length > 0 && (
                                <div className="p-3 border-b border-[#F5F0FF]">
                                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#9B91A7] mb-2 px-1 flex items-center gap-1.5">
                                        <span className="w-1.5 h-1.5 rounded-full bg-[#EF4444]" />
                                        Live Streams
                                    </div>
                                    <div className="space-y-1.5">
                                        {suggestions.streams.map((stream) => (
                                            <Link
                                                key={stream.id}
                                                href={stream.unique_id ? `/stream/${stream.unique_id}` : `/stream/${stream.channel?.slug || stream.id}`}
                                                onClick={() => setShowSuggestions(false)}
                                                className="flex items-center gap-3 p-2 rounded-xl hover:bg-[#F5F0FF] transition group"
                                            >
                                                <div className="relative w-14 h-9 rounded-lg overflow-hidden bg-black shrink-0">
                                                    <img
                                                        src={stream.thumbnail_url || '/images/streamverse/stream-epic-rank.png'}
                                                        alt={stream.title}
                                                        className="w-full h-full object-cover"
                                                    />
                                                    <span className="absolute top-1 left-1 px-1 py-0.2 rounded bg-[#EF4444] text-white text-[8px] font-bold">
                                                        LIVE
                                                    </span>
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <p className="text-xs font-bold text-[#211533] group-hover:text-[#7C3AED] transition truncate">
                                                        {stream.title}
                                                    </p>
                                                    <p className="text-[11px] text-[#746783] truncate">
                                                        {stream.channel?.name}
                                                    </p>
                                                </div>
                                                <div className="text-[10px] font-semibold text-[#7C3AED] bg-[#EDE3FF] px-2 py-0.5 rounded-full shrink-0">
                                                    {stream.current_viewers} viewers
                                                </div>
                                            </Link>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* 2. Channels Matches */}
                            {suggestions.channels && suggestions.channels.length > 0 && (
                                <div className="p-3 border-b border-[#F5F0FF]">
                                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#9B91A7] mb-2 px-1">
                                        Creators & Channels
                                    </div>
                                    <div className="space-y-1">
                                        {suggestions.channels.map((ch) => (
                                            <Link
                                                key={ch.id}
                                                href={`/channel/${ch.slug}`}
                                                onClick={() => setShowSuggestions(false)}
                                                className="flex items-center justify-between p-2 rounded-xl hover:bg-[#F5F0FF] transition group"
                                            >
                                                <div className="flex items-center gap-2.5 min-w-0">
                                                    <img
                                                        src={ch.avatar_url || '/images/streamverse/avatar-ninja.png'}
                                                        alt={ch.name}
                                                        className="w-7 h-7 rounded-full object-cover ring-1 ring-[#E9DDFB] shrink-0"
                                                    />
                                                    <div className="min-w-0">
                                                        <div className="flex items-center gap-1">
                                                            <span className="font-bold text-xs text-[#211533] group-hover:text-[#7C3AED] transition truncate">
                                                                {ch.name}
                                                            </span>
                                                            {ch.is_verified && (
                                                                <svg className="w-3.5 h-3.5 text-[#3B82F6] shrink-0" viewBox="0 0 20 20" fill="currentColor">
                                                                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                                                                </svg>
                                                            )}
                                                        </div>
                                                        <span className="text-[10px] text-[#746783]">
                                                            @{ch.slug}
                                                        </span>
                                                    </div>
                                                </div>
                                                {ch.is_live && (
                                                    <span className="text-[10px] font-extrabold text-[#EF4444] bg-[#FEE2E2] px-2 py-0.5 rounded-full">
                                                        • LIVE
                                                    </span>
                                                )}
                                            </Link>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* 3. Categories Matches */}
                            {suggestions.categories && suggestions.categories.length > 0 && (
                                <div className="p-3 border-b border-[#F5F0FF]">
                                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#9B91A7] mb-2 px-1">
                                        Categories
                                    </div>
                                    <div className="grid grid-cols-2 gap-1.5">
                                        {suggestions.categories.map((cat) => (
                                            <Link
                                                key={cat.id}
                                                href={`/category/${cat.slug}`}
                                                onClick={() => setShowSuggestions(false)}
                                                className="flex items-center gap-2 p-2 rounded-xl hover:bg-[#F5F0FF] transition"
                                            >
                                                <div className="w-6 h-6 rounded-lg bg-[#EDE3FF] text-[#7C3AED] flex items-center justify-center shrink-0">
                                                    <Gamepad2 className="w-3.5 h-3.5" />
                                                </div>
                                                <div className="min-w-0">
                                                    <span className="font-bold text-xs text-[#211533] block truncate">
                                                        {cat.name}
                                                    </span>
                                                    <span className="text-[10px] text-[#746783]">
                                                        {cat.live_channels_count || 0} live
                                                    </span>
                                                </div>
                                            </Link>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* 4. Tags Matches */}
                            {suggestions.tags && suggestions.tags.length > 0 && (
                                <div className="p-3 border-b border-[#F5F0FF]">
                                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#9B91A7] mb-2 px-1">
                                        Tags
                                    </div>
                                    <div className="flex flex-wrap gap-1.5 px-1">
                                        {suggestions.tags.map((t) => (
                                            <Link
                                                key={t.tag}
                                                href={`/browse?tag=${encodeURIComponent(t.tag)}`}
                                                onClick={() => setShowSuggestions(false)}
                                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F5F0FF] hover:bg-[#EDE3FF] text-[#7C3AED] text-xs font-semibold transition"
                                            >
                                                <Hash className="w-3 h-3" />
                                                {t.tag}
                                                <span className="text-[10px] text-[#9B91A7]">{t.count} live</span>
                                            </Link>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* No results message */}
                            {(!suggestions.streams || suggestions.streams.length === 0) &&
                             (!suggestions.channels || suggestions.channels.length === 0) &&
                             (!suggestions.categories || suggestions.categories.length === 0) &&
                             (!suggestions.tags || suggestions.tags.length === 0) && (
                                <div className="p-6 text-center text-[#9B91A7] text-xs">
                                    No live matches found for "{searchQuery}".
                                </div>
                            )}

                            {/* Bottom See All link */}
                            <Link
                                href={`/browse?q=${encodeURIComponent(searchQuery)}`}
                                onClick={() => setShowSuggestions(false)}
                                className="block p-3 text-center text-xs font-bold text-[#7C3AED] bg-[#FAF8FF] hover:bg-[#EDE3FF] transition"
                            >
                                See all search results for "{searchQuery}" →
                            </Link>
                        </div>
                    )}
                </div>

                {/* Right: Notification Center & Auth Actions */}
                <div className="flex items-center gap-3 shrink-0">
                    {/* Interactive Notification Bell — Only for logged-in users */}
                    {auth?.user && (
                        <div ref={notifRef} className="sm:relative">
                            <button
                                type="button"
                                onClick={() => setNotificationsOpen(!notificationsOpen)}
                                className="relative p-2 rounded-full text-[#211533] hover:bg-[#F5F0FF] hover:text-[#7C3AED] transition"
                                aria-label="Notifications"
                            >
                                <Bell className="w-4 h-4 text-[#7C3AED]" />
                                {unreadCount > 0 && (
                                    <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[#EF4444] text-white text-[9px] font-bold flex items-center justify-center shadow-sm">
                                        {unreadCount}
                                    </span>
                                )}
                            </button>

                            {/* Notifications Dropdown Panel */}
                            {notificationsOpen && (
                                <div className="absolute left-3 right-3 top-full mt-2 sm:left-auto sm:right-0 sm:top-auto sm:w-96 bg-white rounded-2xl shadow-2xl border border-[#E9DDFB] overflow-hidden z-50 animate-in fade-in zoom-in-95 duration-150">
                                    <div className="px-4 py-3 bg-[#FAF8FF] border-b border-[#E9DDFB] flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <Bell className="w-4 h-4 text-[#7C3AED]" />
                                            <span className="font-extrabold text-sm text-[#211533]">Notifications</span>
                                            {unreadCount > 0 && (
                                                <span className="px-2 py-0.5 rounded-full bg-[#7C3AED] text-white text-[10px] font-bold">
                                                    {unreadCount} new
                                                </span>
                                            )}
                                        </div>
                                        {unreadCount > 0 && (
                                            <button
                                                onClick={handleMarkAllRead}
                                                className="text-xs font-semibold text-[#7C3AED] hover:underline"
                                            >
                                                Mark all as read
                                            </button>
                                        )}
                                    </div>

                                    {/* Notifications List */}
                                    <div className="max-h-[380px] overflow-y-auto divide-y divide-[#F5F0FF]">
                                        {notifications.length === 0 ? (
                                            <div className="p-8 text-center text-[#9B91A7] text-xs">
                                                No new notifications right now.
                                            </div>
                                        ) : (
                                            notifications.map((n) => (
                                                <Link
                                                    key={n.id}
                                                    href={n.link}
                                                    onClick={() => {
                                                        setNotificationsOpen(false);
                                                        handleReadNotification(n.id);
                                                    }}
                                                    className={`flex items-start gap-3 p-3.5 hover:bg-[#F5F0FF] transition ${
                                                        n.unread ? 'bg-[#FAF8FF]' : 'bg-white'
                                                    }`}
                                                >
                                                    {n.avatar ? (
                                                        <img
                                                            src={n.avatar}
                                                            alt=""
                                                            className="w-9 h-9 rounded-full object-cover ring-2 ring-[#7C3AED]/30 shrink-0 mt-0.5"
                                                        />
                                                    ) : (
                                                        <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-[#7C3AED] to-[#A855F7] text-white flex items-center justify-center shrink-0 mt-0.5">
                                                            <Radio className="w-4 h-4" />
                                                        </div>
                                                    )}
                                                    <div className="flex-1 min-w-0">
                                                        <div className="flex items-center justify-between gap-1">
                                                            <p className="font-bold text-xs text-[#211533] truncate">
                                                                {n.title}
                                                            </p>
                                                            {n.unread && (
                                                                <span className="w-2 h-2 rounded-full bg-[#7C3AED] shrink-0" />
                                                            )}
                                                        </div>
                                                        <p className="text-[11px] text-[#746783] line-clamp-1 mt-0.5">
                                                            {n.description}
                                                        </p>
                                                        <span className="text-[10px] text-[#9B91A7] mt-1 block">
                                                            {n.time}
                                                        </span>
                                                    </div>
                                                </Link>
                                            ))
                                        )}
                                    </div>

                                    <div className="p-2.5 bg-[#FAF8FF] border-t border-[#E9DDFB] text-center">
                                        <button
                                            onClick={handleMarkAllRead}
                                            className="text-xs font-bold text-[#7C3AED] hover:underline"
                                        >
                                            Mark all notifications as read ✓
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {auth?.user ? (
                        <div className="relative">
                            <button
                                onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                                className="flex items-center gap-2 p-1 rounded-full hover:bg-[#F5F0FF] transition border border-transparent hover:border-[#E9DDFB]"
                            >
                                <img
                                    src={auth.user.avatar_url || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&auto=format&fit=crop&q=80'}
                                    alt={auth.user.name}
                                    className="w-7 h-7 rounded-full object-cover ring-2 ring-[#7C3AED]/30"
                                />
                                <span className="hidden lg:block text-xs font-semibold text-[#211533] max-w-[100px] truncate">
                                    {auth.user.name}
                                </span>
                                <ChevronDown className="w-3.5 h-3.5 text-[#9B91A7]" />
                            </button>

                            {/* Dropdown Menu */}
                            {userDropdownOpen && (
                                <div
                                    className="absolute right-0 mt-2 w-52 bg-white rounded-2xl shadow-xl border border-[#E9DDFB] py-2 z-50 animate-in fade-in zoom-in-95 duration-150"
                                    onClick={() => setUserDropdownOpen(false)}
                                >
                                    <div className="px-4 py-2 border-b border-[#F5F0FF]">
                                        <p className="text-xs font-bold text-[#211533] truncate">{auth.user.name}</p>
                                        <p className="text-[11px] text-[#746783] truncate">@{auth.user.username}</p>
                                        <span className="inline-block mt-1 px-2 py-0.5 text-[9px] font-bold rounded-full bg-[#EDE3FF] text-[#7C3AED] uppercase">
                                            {auth.user.role.replace('_', ' ')}
                                        </span>
                                    </div>

                                    <div className="py-1">
                                        <Link
                                            href={`/channel/${auth.user.channel?.slug || auth.user.username}`}
                                            className="flex items-center gap-2 px-4 py-1.5 text-xs text-[#746783] hover:text-[#7C3AED] hover:bg-[#F5F0FF] transition"
                                        >
                                            <Tv className="w-3.5 h-3.5" />
                                            My Channel
                                        </Link>

                                        <Link
                                            href="/dashboard"
                                            className="flex items-center gap-2 px-4 py-1.5 text-xs text-[#746783] hover:text-[#7C3AED] hover:bg-[#F5F0FF] transition"
                                        >
                                            <Video className="w-3.5 h-3.5" />
                                            Streamer Dashboard
                                        </Link>

                                        {(auth.user.role === 'admin' || auth.user.role === 'super_admin') && (
                                            <Link
                                                href="/admin"
                                                className="flex items-center gap-2 px-4 py-1.5 text-xs text-[#7C3AED] font-semibold hover:bg-[#EDE3FF] transition"
                                            >
                                                <Shield className="w-3.5 h-3.5" />
                                                Admin Panel
                                            </Link>
                                        )}

                                        <Link
                                            href="/profile"
                                            className="flex items-center gap-2 px-4 py-1.5 text-xs text-[#746783] hover:text-[#7C3AED] hover:bg-[#F5F0FF] transition"
                                        >
                                            <Settings className="w-3.5 h-3.5" />
                                            Account Settings
                                        </Link>
                                    </div>

                                    <div className="pt-1 border-t border-[#F5F0FF]">
                                        <Link
                                            href="/logout"
                                            method="post"
                                            as="button"
                                            className="w-full text-left flex items-center gap-2 px-4 py-1.5 text-xs text-[#EF4444] hover:bg-[#FEF2F2] transition"
                                        >
                                            <LogOut className="w-3.5 h-3.5" />
                                            Log Out
                                        </Link>
                                    </div>
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="hidden sm:flex items-center gap-2">
                            {/* Login Button (phones use the menu drawer instead) */}
                            <Link
                                href="/login"
                                className="px-4 py-1.5 rounded-full text-xs font-semibold text-[#211533] bg-white border border-[#E9DDFB] hover:border-[#7C3AED] hover:text-[#7C3AED] transition"
                            >
                                Login
                            </Link>

                            {/* Register Button */}
                            <Link
                                href="/register"
                                className="px-4 py-1.5 rounded-full text-xs font-bold text-white bg-[#7C3AED] hover:bg-[#6D28D9] transition shadow-sm"
                            >
                                Register
                            </Link>
                        </div>
                    )}

                    {/* Phones: search icon (the inline search bar only shows from sm up) */}
                    <button
                        type="button"
                        onClick={() => {
                            setMobileSearchOpen(!mobileSearchOpen);
                            setMobileMenuOpen(false);
                        }}
                        className="sm:hidden p-1.5 rounded-lg text-[#746783] hover:bg-[#F5F0FF]"
                        aria-label="Search"
                        aria-expanded={mobileSearchOpen}
                    >
                        {mobileSearchOpen ? <X className="w-5 h-5" /> : <Search className="w-5 h-5" />}
                    </button>

                    {/* Mobile Menu Toggle */}
                    <button
                        onClick={() => {
                            setMobileMenuOpen(!mobileMenuOpen);
                            setMobileSearchOpen(false);
                        }}
                        className="md:hidden p-1.5 rounded-lg text-[#746783] hover:bg-[#F5F0FF]"
                        aria-label="Toggle mobile menu"
                    >
                        {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                    </button>
                </div>
            </div>

            {/* Mobile Nav Drawer */}
            {mobileMenuOpen && (
                <div className="md:hidden border-t border-[#E9DDFB] bg-white px-4 py-3 space-y-2 animate-in slide-in-from-top duration-200">
                    <div className="flex flex-col gap-1">
                        <Link href="/" className="px-3 py-2 rounded-lg bg-[#7C3AED] text-white font-semibold text-xs flex items-center gap-2">
                            <Home className="w-3.5 h-3.5" />
                            Home
                        </Link>
                        <Link href="/browse" className="px-3 py-2 rounded-lg text-[#211533] hover:bg-[#F5F0FF] font-semibold text-xs flex items-center gap-2">
                            <Compass className="w-3.5 h-3.5 text-[#7C3AED]" />
                            Browse
                        </Link>
                        <Link href="/categories" className="px-3 py-2 rounded-lg text-[#211533] hover:bg-[#F5F0FF] font-semibold text-xs flex items-center gap-2">
                            <LayoutGrid className="w-3.5 h-3.5 text-[#7C3AED]" />
                            Categories
                        </Link>
                        <Link href="/following" className="px-3 py-2 rounded-lg text-[#211533] hover:bg-[#F5F0FF] font-semibold text-xs flex items-center gap-2">
                            <Heart className="w-3.5 h-3.5 text-[#7C3AED]" />
                            Following
                        </Link>
                    </div>

                    {/* Account actions: on phones the Login/Register buttons live here instead of the top bar */}
                    <div className="pt-2 mt-2 border-t border-[#F5F0FF] flex flex-col gap-1">
                        {auth?.user ? (
                            <>
                                <Link href={`/channel/${auth.user.channel?.slug || auth.user.username}`} className="px-3 py-2 rounded-lg text-[#746783] hover:bg-[#F5F0FF] font-semibold text-xs flex items-center gap-2">
                                    <Tv className="w-3.5 h-3.5" />
                                    My Channel
                                </Link>
                                <Link href="/dashboard" className="px-3 py-2 rounded-lg text-[#746783] hover:bg-[#F5F0FF] font-semibold text-xs flex items-center gap-2">
                                    <Video className="w-3.5 h-3.5" />
                                    Streamer Dashboard
                                </Link>
                                {(auth.user.role === 'admin' || auth.user.role === 'super_admin') && (
                                    <Link href="/admin" className="px-3 py-2 rounded-lg text-[#7C3AED] hover:bg-[#EDE3FF] font-semibold text-xs flex items-center gap-2">
                                        <Shield className="w-3.5 h-3.5" />
                                        Admin Panel
                                    </Link>
                                )}
                                <Link href="/profile" className="px-3 py-2 rounded-lg text-[#746783] hover:bg-[#F5F0FF] font-semibold text-xs flex items-center gap-2">
                                    <Settings className="w-3.5 h-3.5" />
                                    Account Settings
                                </Link>
                                <Link href="/logout" method="post" as="button" className="w-full text-left px-3 py-2 rounded-lg text-[#EF4444] hover:bg-[#FEF2F2] font-semibold text-xs flex items-center gap-2">
                                    <LogOut className="w-3.5 h-3.5" />
                                    Log Out
                                </Link>
                            </>
                        ) : (
                            <div className="grid grid-cols-2 gap-2">
                                <Link href="/login" className="px-3 py-2 rounded-xl text-center border border-[#E9DDFB] bg-white text-[#211533] font-bold text-xs flex items-center justify-center gap-1.5">
                                    <LogIn className="w-3.5 h-3.5" />
                                    Login
                                </Link>
                                <Link href="/register" className="px-3 py-2 rounded-xl text-center bg-[#7C3AED] text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm">
                                    <UserPlus className="w-3.5 h-3.5" />
                                    Register
                                </Link>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </header>
    );
}
