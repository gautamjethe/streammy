import React, { useState, useEffect, useRef } from 'react';
import { Link, usePage, router } from '@inertiajs/react';
import { PageProps } from '@/types';
import NotificationBell from '@/Components/NotificationBell';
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


    // User dropdown & mobile menu state
    const [userDropdownOpen, setUserDropdownOpen] = useState(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    // On phones the search bar is hidden until the search icon is tapped
    const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

    const searchRef = useRef<HTMLDivElement>(null);
    const searchInputRef = useRef<HTMLInputElement>(null);
    const debounceTimeout = useRef<NodeJS.Timeout | null>(null);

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
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Press "/" anywhere (outside a text field) to jump to search
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
            const el = e.target as HTMLElement | null;
            if (el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))) return;
            e.preventDefault();
            if (window.matchMedia('(max-width: 639px)').matches) setMobileSearchOpen(true);
            searchInputRef.current?.focus();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    // Form submission
    const handleSearchSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setShowSuggestions(false);
        if (searchQuery.trim()) {
            router.get('/browse', { q: searchQuery });
        }
    };

    const isCurrent = (path: string) => {
        if (path === '/' && url === '/') return true;
        if (path !== '/' && url.startsWith(path)) return true;
        return false;
    };

    return (
        <header className="sticky top-0 z-50 w-full bg-[#0D0F14]/90 backdrop-blur-md border-b border-[#232733]">
            <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-12 flex items-center justify-between h-14 md:h-16 gap-4">
                {/* Left: Brand & Navigation Pills */}
                <div className="flex items-center gap-3 lg:gap-6 shrink-0">
                    {/* Brand Logo */}
                    <Link href="/" className="flex items-center gap-2 group shrink-0">
                        <div className="w-8 h-8 rounded-lg bg-[#7C3AED] flex items-center justify-center text-white group-hover:bg-[#6D28D9] transition-colors">
                            {/* Play Icon */}
                            <svg className="w-4 h-4 fill-white ml-0.5" viewBox="0 0 24 24">
                                <path d="M5 3l14 9-14 9V3z" />
                            </svg>
                        </div>
                        <span className="font-bold text-base min-[380px]:text-lg tracking-tight text-[#ECEEF3]">
                            StreamVerse
                        </span>
                    </Link>

                    {/* Navigation Pills */}
                    <nav className="hidden md:flex items-center gap-1 text-sm">
                        {/* Home Pill */}
                        <Link
                            href="/"
                            className={`px-3 py-1.5 rounded-lg font-medium flex items-center gap-1.5 transition ${
                                isCurrent('/')
                                    ? 'bg-[#1C1F28] text-[#ECEEF3]'
                                    : 'text-[#9AA1B2] hover:text-[#ECEEF3] hover:bg-[#181B23]'
                            }`}
                        >
                            <Home className="w-3.5 h-3.5" />
                            <span>Home</span>
                        </Link>

                        {/* Browse Pill */}
                        <Link
                            href="/browse"
                            className={`px-3 py-1.5 rounded-lg font-medium flex items-center gap-1.5 transition ${
                                isCurrent('/browse') && !url.includes('following')
                                    ? 'bg-[#1C1F28] text-[#ECEEF3]'
                                    : 'text-[#9AA1B2] hover:text-[#ECEEF3] hover:bg-[#181B23]'
                            }`}
                        >
                            <Compass className={`w-3.5 h-3.5 `} />
                            <span>Browse</span>
                        </Link>

                        {/* Categories Link */}
                        <Link
                            href="/categories"
                            className={`px-3 py-1.5 rounded-lg font-medium flex items-center gap-1.5 transition ${
                                isCurrent('/categories')
                                    ? 'bg-[#1C1F28] text-[#ECEEF3]'
                                    : 'text-[#9AA1B2] hover:text-[#ECEEF3] hover:bg-[#181B23]'
                            }`}
                        >
                            <LayoutGrid className={`w-3.5 h-3.5 `} />
                            <span>Categories</span>
                        </Link>

                        {/* Following Link */}
                        <Link
                            href="/following"
                            className={`px-3 py-1.5 rounded-lg font-medium flex items-center gap-1.5 transition ${
                                isCurrent('/following') || url.includes('following')
                                    ? 'bg-[#1C1F28] text-[#ECEEF3]'
                                    : 'text-[#9AA1B2] hover:text-[#ECEEF3] hover:bg-[#181B23]'
                            }`}
                        >
                            <Heart className={`w-3.5 h-3.5 `} />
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
                            ? 'absolute left-0 right-0 top-full z-40 bg-[#12141A] border-b border-[#232733] px-4 py-3 shadow-md'
                            : 'hidden'
                    } sm:block sm:relative sm:top-auto sm:z-auto sm:flex-1 sm:max-w-md sm:bg-transparent sm:border-0 sm:p-0 sm:shadow-none`}
                >
                    <form onSubmit={handleSearchSubmit} className="relative w-full">
                        <Search className="w-3.5 h-3.5 text-[#8A91A3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                            ref={searchInputRef}
                            type="text"
                            placeholder="Search streams, games, creators"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            onFocus={() => {
                                if (searchQuery.trim().length > 0) setShowSuggestions(true);
                            }}
                            className="w-full pl-9 pr-9 py-2 text-sm bg-[#12141A] hover:border-[#2A2F3C] focus:bg-[#0D0F14] border border-[#232733] focus:border-[#7C3AED] rounded-lg text-[#ECEEF3] placeholder-[#6F7689] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/25 transition"
                        />
                        {!searchQuery && (
                            <kbd className="hidden sm:flex absolute right-2.5 top-1/2 -translate-y-1/2 items-center justify-center w-5 h-5 rounded border border-[#2A2F3C] bg-[#181B23] text-[11px] font-medium text-[#8A91A3] pointer-events-none">
                                /
                            </kbd>
                        )}
                        {searchQuery && (
                            <button
                                type="button"
                                aria-label="Clear search"
                                onClick={() => {
                                    setSearchQuery('');
                                    setShowSuggestions(false);
                                }}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8A91A3] hover:text-[#ECEEF3]"
                            >
                                <X className="w-3.5 h-3.5" />
                            </button>
                        )}
                    </form>

                    {/* Live Search Suggestions Dropdown */}
                    {showSuggestions && suggestions && (
                        <div className="absolute left-0 right-0 mt-2 bg-[#12141A] rounded-2xl shadow-2xl border border-[#232733] overflow-hidden z-50 animate-in fade-in zoom-in-95 duration-150 max-h-[min(480px,55vh)] overflow-y-auto">
                            {/* 1. Live Streams Matches */}
                            {suggestions.streams && suggestions.streams.length > 0 && (
                                <div className="p-3 border-b border-[#1C1F28]">
                                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#8A91A3] mb-2 px-1 flex items-center gap-1.5">
                                        <span className="w-1.5 h-1.5 rounded-full bg-[#DC2626]" />
                                        Live Streams
                                    </div>
                                    <div className="space-y-1.5">
                                        {suggestions.streams.map((stream) => (
                                            <Link
                                                key={stream.id}
                                                href={stream.unique_id ? `/stream/${stream.unique_id}` : `/stream/${stream.channel?.slug || stream.id}`}
                                                onClick={() => setShowSuggestions(false)}
                                                className="flex items-center gap-3 p-2 rounded-xl hover:bg-[#181B23] transition group"
                                            >
                                                <div className="relative w-14 h-9 rounded-lg overflow-hidden bg-black shrink-0">
                                                    <img
                                                        src={stream.thumbnail_url || '/images/streamverse/stream-epic-rank.png'}
                                                        alt={stream.title}
                                                        className="w-full h-full object-cover"
                                                    />
                                                    <span className="absolute top-1 left-1 px-1 py-0.2 rounded bg-[#DC2626] text-white text-[8px] font-bold">
                                                        LIVE
                                                    </span>
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <p className="text-xs font-bold text-[#ECEEF3] group-hover:text-[#A78BFA] transition truncate">
                                                        {stream.title}
                                                    </p>
                                                    <p className="text-[11px] text-[#9AA1B2] truncate">
                                                        {stream.channel?.name}
                                                    </p>
                                                </div>
                                                <div className="text-[10px] font-semibold text-[#A78BFA] bg-[#2A2140] px-2 py-0.5 rounded-full shrink-0">
                                                    {stream.current_viewers} viewers
                                                </div>
                                            </Link>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* 2. Channels Matches */}
                            {suggestions.channels && suggestions.channels.length > 0 && (
                                <div className="p-3 border-b border-[#1C1F28]">
                                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#8A91A3] mb-2 px-1">
                                        Creators & Channels
                                    </div>
                                    <div className="space-y-1">
                                        {suggestions.channels.map((ch) => (
                                            <Link
                                                key={ch.id}
                                                href={`/channel/${ch.slug}`}
                                                onClick={() => setShowSuggestions(false)}
                                                className="flex items-center justify-between p-2 rounded-xl hover:bg-[#181B23] transition group"
                                            >
                                                <div className="flex items-center gap-2.5 min-w-0">
                                                    <img
                                                        src={ch.avatar_url || '/images/streamverse/avatar-ninja.png'}
                                                        alt={ch.name}
                                                        className="w-7 h-7 rounded-full object-cover ring-1 ring-[#232733] shrink-0"
                                                    />
                                                    <div className="min-w-0">
                                                        <div className="flex items-center gap-1">
                                                            <span className="font-bold text-xs text-[#ECEEF3] group-hover:text-[#A78BFA] transition truncate">
                                                                {ch.name}
                                                            </span>
                                                            {ch.is_verified && (
                                                                <svg className="w-3.5 h-3.5 text-[#3B82F6] shrink-0" viewBox="0 0 20 20" fill="currentColor">
                                                                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                                                                </svg>
                                                            )}
                                                        </div>
                                                        <span className="text-[10px] text-[#9AA1B2]">
                                                            @{ch.slug}
                                                        </span>
                                                    </div>
                                                </div>
                                                {ch.is_live && (
                                                    <span className="text-[10px] font-bold text-[#F87171] bg-[#2A1215] px-2 py-0.5 rounded-full">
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
                                <div className="p-3 border-b border-[#1C1F28]">
                                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#8A91A3] mb-2 px-1">
                                        Categories
                                    </div>
                                    <div className="grid grid-cols-2 gap-1.5">
                                        {suggestions.categories.map((cat) => (
                                            <Link
                                                key={cat.id}
                                                href={`/category/${cat.slug}`}
                                                onClick={() => setShowSuggestions(false)}
                                                className="flex items-center gap-2 p-2 rounded-xl hover:bg-[#181B23] transition"
                                            >
                                                <div className="w-6 h-6 rounded-lg bg-[#2A2140] text-[#A78BFA] flex items-center justify-center shrink-0">
                                                    <Gamepad2 className="w-3.5 h-3.5" />
                                                </div>
                                                <div className="min-w-0">
                                                    <span className="font-bold text-xs text-[#ECEEF3] block truncate">
                                                        {cat.name}
                                                    </span>
                                                    <span className="text-[10px] text-[#9AA1B2]">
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
                                <div className="p-3 border-b border-[#1C1F28]">
                                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#8A91A3] mb-2 px-1">
                                        Tags
                                    </div>
                                    <div className="flex flex-wrap gap-1.5 px-1">
                                        {suggestions.tags.map((t) => (
                                            <Link
                                                key={t.tag}
                                                href={`/browse?tag=${encodeURIComponent(t.tag)}`}
                                                onClick={() => setShowSuggestions(false)}
                                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#181B23] hover:bg-[#2A2140] text-[#A78BFA] text-xs font-semibold transition"
                                            >
                                                <Hash className="w-3 h-3" />
                                                {t.tag}
                                                <span className="text-[10px] text-[#8A91A3]">{t.count} live</span>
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
                                <div className="p-6 text-center text-[#8A91A3] text-xs">
                                    No live matches found for "{searchQuery}".
                                </div>
                            )}

                            {/* Bottom See All link */}
                            <Link
                                href={`/browse?q=${encodeURIComponent(searchQuery)}`}
                                onClick={() => setShowSuggestions(false)}
                                className="block p-3 text-center text-xs font-bold text-[#A78BFA] bg-[#0D0F14] hover:bg-[#2A2140] transition"
                            >
                                See all search results for "{searchQuery}" →
                            </Link>
                        </div>
                    )}
                </div>

                {/* Right: Notification Center & Auth Actions */}
                <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                    {/* Streamers: quick link to the dashboard to go live */}
                    {auth?.user && (
                        <Link
                            href="/dashboard"
                            className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold text-white bg-[#7C3AED] hover:bg-[#6D28D9] transition"
                        >
                            <Radio className="w-4 h-4" />
                            Go live
                        </Link>
                    )}

                    {/* Notification centre (logged-in users) */}
                    <NotificationBell />

                    {auth?.user ? (
                        <div className="relative">
                            <button
                                onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                                className="flex items-center gap-2 p-1 rounded-full hover:bg-[#181B23] transition border border-transparent hover:border-[#232733]"
                            >
                                <img
                                    src={auth.user.avatar_url || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&auto=format&fit=crop&q=80'}
                                    alt={auth.user.name}
                                    className="w-7 h-7 rounded-full object-cover border border-[#2A2F3C]"
                                />
                                <span className="hidden lg:block text-xs font-semibold text-[#ECEEF3] max-w-[100px] truncate">
                                    {auth.user.name}
                                </span>
                                <ChevronDown className="w-3.5 h-3.5 text-[#8A91A3]" />
                            </button>

                            {/* Dropdown Menu */}
                            {userDropdownOpen && (
                                <div
                                    className="absolute right-0 mt-2 w-52 bg-[#12141A] rounded-xl shadow-xl shadow-black/40 border border-[#232733] py-2 z-50 animate-in fade-in zoom-in-95 duration-150"
                                    onClick={() => setUserDropdownOpen(false)}
                                >
                                    <div className="px-4 py-2 border-b border-[#1C1F28]">
                                        <p className="text-xs font-bold text-[#ECEEF3] truncate">{auth.user.name}</p>
                                        <p className="text-[11px] text-[#9AA1B2] truncate">@{auth.user.username}</p>
                                        <span className="inline-block mt-1 px-2 py-0.5 text-[9px] font-bold rounded-full bg-[#2A2140] text-[#A78BFA] uppercase">
                                            {auth.user.role.replace('_', ' ')}
                                        </span>
                                    </div>

                                    <div className="py-1">
                                        <Link
                                            href={`/channel/${auth.user.channel?.slug || auth.user.username}`}
                                            className="flex items-center gap-2 px-4 py-1.5 text-xs text-[#9AA1B2] hover:text-[#A78BFA] hover:bg-[#181B23] transition"
                                        >
                                            <Tv className="w-3.5 h-3.5" />
                                            My Channel
                                        </Link>

                                        <Link
                                            href="/dashboard"
                                            className="flex items-center gap-2 px-4 py-1.5 text-xs text-[#9AA1B2] hover:text-[#A78BFA] hover:bg-[#181B23] transition"
                                        >
                                            <Video className="w-3.5 h-3.5" />
                                            Streamer Dashboard
                                        </Link>

                                        {(auth.user.role === 'admin' || auth.user.role === 'super_admin') && (
                                            <Link
                                                href="/admin"
                                                className="flex items-center gap-2 px-4 py-1.5 text-xs text-[#A78BFA] font-semibold hover:bg-[#2A2140] transition"
                                            >
                                                <Shield className="w-3.5 h-3.5" />
                                                Admin Panel
                                            </Link>
                                        )}

                                        <Link
                                            href="/profile"
                                            className="flex items-center gap-2 px-4 py-1.5 text-xs text-[#9AA1B2] hover:text-[#A78BFA] hover:bg-[#181B23] transition"
                                        >
                                            <Settings className="w-3.5 h-3.5" />
                                            Account Settings
                                        </Link>
                                    </div>

                                    <div className="pt-1 border-t border-[#1C1F28]">
                                        <Link
                                            href="/logout"
                                            method="post"
                                            as="button"
                                            className="w-full text-left flex items-center gap-2 px-4 py-1.5 text-xs text-[#F87171] hover:bg-[#2A1215] transition"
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
                                className="px-3.5 py-1.5 rounded-lg text-sm font-semibold text-[#ECEEF3] bg-[#181B23] border border-[#2A2F3C] hover:bg-[#1C1F28] transition"
                            >
                                Log in
                            </Link>

                            {/* Register Button */}
                            <Link
                                href="/register"
                                className="px-3.5 py-1.5 rounded-lg text-sm font-semibold text-white bg-[#7C3AED] hover:bg-[#6D28D9] transition"
                            >
                                Sign up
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
                        className="sm:hidden p-1.5 rounded-lg text-[#9AA1B2] hover:bg-[#181B23]"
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
                        className="md:hidden p-1.5 rounded-lg text-[#9AA1B2] hover:bg-[#181B23]"
                        aria-label="Toggle mobile menu"
                    >
                        {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                    </button>
                </div>
            </div>

            {/* Mobile Nav Drawer */}
            {mobileMenuOpen && (
                <div className="md:hidden border-t border-[#232733] bg-[#12141A] px-4 py-3 space-y-2 animate-in slide-in-from-top duration-200">
                    <div className="flex flex-col gap-1">
                        <Link href="/" className="px-3 py-2 rounded-lg bg-[#7C3AED] text-white font-semibold text-xs flex items-center gap-2">
                            <Home className="w-3.5 h-3.5" />
                            Home
                        </Link>
                        <Link href="/browse" className="px-3 py-2 rounded-lg text-[#ECEEF3] hover:bg-[#181B23] font-semibold text-xs flex items-center gap-2">
                            <Compass className="w-3.5 h-3.5 text-[#A78BFA]" />
                            Browse
                        </Link>
                        <Link href="/categories" className="px-3 py-2 rounded-lg text-[#ECEEF3] hover:bg-[#181B23] font-semibold text-xs flex items-center gap-2">
                            <LayoutGrid className="w-3.5 h-3.5 text-[#A78BFA]" />
                            Categories
                        </Link>
                        <Link href="/following" className="px-3 py-2 rounded-lg text-[#ECEEF3] hover:bg-[#181B23] font-semibold text-xs flex items-center gap-2">
                            <Heart className="w-3.5 h-3.5 text-[#A78BFA]" />
                            Following
                        </Link>
                    </div>

                    {/* Account actions: on phones the Login/Register buttons live here instead of the top bar */}
                    <div className="pt-2 mt-2 border-t border-[#1C1F28] flex flex-col gap-1">
                        {auth?.user ? (
                            <>
                                <Link href={`/channel/${auth.user.channel?.slug || auth.user.username}`} className="px-3 py-2 rounded-lg text-[#9AA1B2] hover:bg-[#181B23] font-semibold text-xs flex items-center gap-2">
                                    <Tv className="w-3.5 h-3.5" />
                                    My Channel
                                </Link>
                                <Link href="/dashboard" className="px-3 py-2 rounded-lg text-[#9AA1B2] hover:bg-[#181B23] font-semibold text-xs flex items-center gap-2">
                                    <Video className="w-3.5 h-3.5" />
                                    Streamer Dashboard
                                </Link>
                                {(auth.user.role === 'admin' || auth.user.role === 'super_admin') && (
                                    <Link href="/admin" className="px-3 py-2 rounded-lg text-[#A78BFA] hover:bg-[#2A2140] font-semibold text-xs flex items-center gap-2">
                                        <Shield className="w-3.5 h-3.5" />
                                        Admin Panel
                                    </Link>
                                )}
                                <Link href="/profile" className="px-3 py-2 rounded-lg text-[#9AA1B2] hover:bg-[#181B23] font-semibold text-xs flex items-center gap-2">
                                    <Settings className="w-3.5 h-3.5" />
                                    Account Settings
                                </Link>
                                <Link href="/logout" method="post" as="button" className="w-full text-left px-3 py-2 rounded-lg text-[#F87171] hover:bg-[#2A1215] font-semibold text-xs flex items-center gap-2">
                                    <LogOut className="w-3.5 h-3.5" />
                                    Log Out
                                </Link>
                            </>
                        ) : (
                            <div className="grid grid-cols-2 gap-2">
                                <Link href="/login" className="px-3 py-2 rounded-xl text-center border border-[#232733] bg-[#12141A] text-[#ECEEF3] font-bold text-xs flex items-center justify-center gap-1.5">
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
