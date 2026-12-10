import React, { useState, useEffect } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { Stream, Category } from '@/types';
import Navbar from '@/Components/Navbar';
import Footer from '@/Components/Footer';
import StreamCard from '@/Components/StreamCard';
import { PastStreamCard, PastStreamItem } from '@/Components/VodCard';
import FlashMessage from '@/Components/FlashMessage';
import { Compass, Filter, Search, Hash, X } from 'lucide-react';

interface BrowseProps {
    streams: {
        data: Stream[];
        links: any[];
        current_page: number;
        last_page: number;
        total: number;
    };
    categories: Category[];
    // Past broadcasts matching the search (only when searching)
    pastResults?: PastStreamItem[];
    // Languages being streamed in right now, most streams first
    languages?: { code: string; count: number }[];
    // Most used tags across live streams
    popularTags?: { tag: string; count: number }[];
    filters: {
        category?: string;
        language?: string;
        tag?: string;
        sort?: string;
        q?: string;
    };
}

// "es" -> "Spanish", falling back to the code where the browser has no name for it
const languageNames = (() => {
    try {
        return new Intl.DisplayNames(undefined, { type: 'language' });
    } catch {
        return null;
    }
})();
function languageLabel(code: string): string {
    try {
        return languageNames?.of(code) ?? code.toUpperCase();
    } catch {
        return code.toUpperCase();
    }
}

export default function Browse({ streams, categories, pastResults = [], languages = [], popularTags = [], filters }: BrowseProps) {
    const searching = Boolean(filters.q && filters.q.trim());
    const [categoryFilter, setCategoryFilter] = useState(filters.category || '');
    const [languageFilter, setLanguageFilter] = useState(filters.language || '');
    const [sortFilter, setSortFilter] = useState(filters.sort || 'viewers');
    const [searchQuery, setSearchQuery] = useState(filters.q || '');
    const [tagFilter, setTagFilter] = useState(filters.tag || '');

    // Keep the selected language in the list even when no one is streaming in it now
    const languageOptions = languages.some((l) => l.code === languageFilter) || !languageFilter
        ? languages
        : [{ code: languageFilter, count: 0 }, ...languages];

    const chooseTag = (tag: string) => {
        setTagFilter(tag);
        applyFilters({ tag });
    };

    // Live search on type in Browse page
    useEffect(() => {
        const timeout = setTimeout(() => {
            if (searchQuery !== (filters.q || '')) {
                applyFilters({ q: searchQuery });
            }
        }, 300);
        return () => clearTimeout(timeout);
    }, [searchQuery]);

    const applyFilters = (newFilters: Partial<typeof filters>) => {
        router.get(
            '/browse',
            {
                category: newFilters.category !== undefined ? newFilters.category : categoryFilter,
                language: newFilters.language !== undefined ? newFilters.language : languageFilter,
                sort: newFilters.sort !== undefined ? newFilters.sort : sortFilter,
                q: newFilters.q !== undefined ? newFilters.q : searchQuery,
                tag: newFilters.tag !== undefined ? newFilters.tag : tagFilter,
            },
            { preserveState: true }
        );
    };

    return (
        <div className="min-h-screen bg-[#0D0F14] text-[#ECEEF3] flex flex-col font-sans">
            <Head title="Browse Live Streams" />
            <Navbar />
            <FlashMessage />

            <main className="flex-1 px-4 sm:px-8 pt-7 pb-12 w-full max-w-[1224px] mx-auto space-y-6">
                    {/* Header */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <div>
                                <h1 className="text-[26px] font-extrabold tracking-[-0.02em] text-[#ECEEF3]">Browse</h1>
                                <p className="mt-1.5 text-sm text-[#9AA1B2]">
                                    {streams.total} {streams.total === 1 ? 'channel' : 'channels'} live right now
                                </p>
                            </div>
                        </div>

                        {/* Search in Browse */}
                        <div className="relative w-full sm:w-72">
                            <input
                                type="text"
                                placeholder="Search live and past streams"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && applyFilters({ q: searchQuery })}
                                className="w-full pl-9 pr-4 py-2 text-xs bg-[#12141A] border border-[#232733] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#7C3AED]"
                            />
                            <Search className="w-4 h-4 text-[#8A91A3] absolute left-3 top-1/2 -translate-y-1/2" />
                        </div>
                    </div>

                    {/* Filter Bar */}
                    <div className="bg-[#12141A] p-4 rounded-[14px] border border-[#232733] flex flex-wrap items-center gap-4">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-[#9AA1B2] uppercase tracking-wider">
                            <Filter className="w-4 h-4 text-[#A78BFA]" />
                            <span>Filters:</span>
                        </div>

                        {/* Category Dropdown */}
                        <select
                            value={categoryFilter}
                            onChange={(e) => {
                                setCategoryFilter(e.target.value);
                                applyFilters({ category: e.target.value });
                            }}
                            className="text-xs bg-[#0D0F14] border border-[#232733] rounded-xl px-3 py-2 font-medium focus:outline-none focus:ring-2 focus:ring-[#7C3AED]"
                        >
                            <option value="">All Categories</option>
                            {categories.map((c) => (
                                <option key={c.id} value={c.slug}>
                                    {c.name}
                                </option>
                            ))}
                        </select>

                        {/* Language Dropdown */}
                        <select
                            value={languageFilter}
                            onChange={(e) => {
                                setLanguageFilter(e.target.value);
                                applyFilters({ language: e.target.value });
                            }}
                            className="text-xs bg-[#0D0F14] border border-[#232733] rounded-xl px-3 py-2 font-medium focus:outline-none focus:ring-2 focus:ring-[#7C3AED]"
                        >
                            <option value="">All Languages</option>
                            {languageOptions.map((l) => (
                                <option key={l.code} value={l.code}>
                                    {languageLabel(l.code)}{l.count > 0 ? ` (${l.count})` : ''}
                                </option>
                            ))}
                        </select>

                        {/* Sort */}
                        <div className="ml-auto flex items-center gap-2">
                            <span className="text-xs font-semibold text-[#9AA1B2]">Sort by:</span>
                            <select
                                value={sortFilter}
                                onChange={(e) => {
                                    setSortFilter(e.target.value);
                                    applyFilters({ sort: e.target.value });
                                }}
                                className="text-xs bg-[#0D0F14] border border-[#232733] rounded-xl px-3 py-2 font-semibold text-[#A78BFA] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]"
                            >
                                <option value="viewers">Viewers (High to Low)</option>
                                <option value="newest">Recently Started</option>
                            </select>
                        </div>
                    </div>

                    {/* Tags: the active one first, then popular ones */}
                    {(tagFilter || popularTags.length > 0) && (
                        <div className="flex flex-wrap items-center gap-2">
                            {tagFilter && (
                                <button
                                    type="button"
                                    onClick={() => chooseTag('')}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#7C3AED] text-white text-xs font-bold"
                                    aria-label={`Remove tag filter ${tagFilter}`}
                                >
                                    <Hash className="w-3 h-3" />
                                    {tagFilter}
                                    <X className="w-3 h-3 ml-0.5" />
                                </button>
                            )}
                            {popularTags
                                .filter((t) => t.tag.toLowerCase() !== tagFilter.toLowerCase())
                                .map((t) => (
                                    <button
                                        key={t.tag}
                                        type="button"
                                        onClick={() => chooseTag(t.tag)}
                                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#12141A] border border-[#232733] text-[#9AA1B2] hover:border-[#7C3AED] hover:text-[#A78BFA] text-xs font-semibold transition"
                                    >
                                        <Hash className="w-3 h-3" />
                                        {t.tag}
                                        <span className="text-[10px] text-[#8A91A3]">{t.count}</span>
                                    </button>
                                ))}
                        </div>
                    )}

                    {searching && (
                        <h2 className="text-lg font-bold tracking-[-0.01em] text-[#ECEEF3]">
                            Live now
                            <span className="ml-2 text-sm font-semibold text-[#8A91A3]">{streams.total}</span>
                        </h2>
                    )}

                    {/* Streams Grid */}
                    {streams.data.length === 0 && searching && pastResults.length > 0 ? (
                        <p className="rounded-[14px] border border-[#232733] bg-[#12141A] px-5 py-4 text-sm text-[#9AA1B2]">
                            Nobody matching “{filters.q}” is live right now. Past streams that match are listed below.
                        </p>
                    ) : streams.data.length === 0 ? (
                        <div className="bg-[#12141A] rounded-[14px] border border-[#232733] p-12 text-center max-w-lg mx-auto space-y-3">
                            <Compass className="w-12 h-12 text-[#C084FC] mx-auto stroke-1" />
                            <h3 className="font-bold text-lg text-[#ECEEF3]">No live streams match your filter</h3>
                            <p className="text-xs text-[#9AA1B2]">
                                Try clearing the category, language or tag filter to discover other live creators.
                            </p>
                            <button
                                onClick={() => {
                                    setCategoryFilter('');
                                    setLanguageFilter('');
                                    setSearchQuery('');
                                    setTagFilter('');
                                    applyFilters({ category: '', language: '', q: '', tag: '' });
                                }}
                                className="px-4 py-2 bg-gradient-primary text-white text-xs font-bold rounded-xl"
                            >
                                Reset Filters
                            </button>
                        </div>
                    ) : (
                        <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-5">
                            {streams.data.map((stream) => (
                                <StreamCard key={stream.id} stream={stream} />
                            ))}
                        </div>
                    )}

                    {/* Pagination */}
                    {streams.last_page > 1 && (
                        <div className="flex justify-center items-center gap-2 pt-6">
                            {streams.links.map((link, idx) => (
                                <Link
                                    key={idx}
                                    href={link.url || '#'}
                                    dangerouslySetInnerHTML={{ __html: link.label }}
                                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                                        link.active
                                            ? 'bg-gradient-primary text-white'
                                            : link.url
                                            ? 'bg-[#12141A] text-[#9AA1B2] border border-[#232733] hover:bg-[#181B23]'
                                            : 'bg-[#12141A]/50 text-[#8A91A3] cursor-not-allowed border border-[#232733]'
                                    }`}
                                />
                            ))}
                        </div>
                    )}

                    {/* Past broadcasts matching the search */}
                    {searching && (
                        <section className="space-y-4 pt-4">
                            <h2 className="text-lg font-bold tracking-[-0.01em] text-[#ECEEF3]">
                                Past streams
                                <span className="ml-2 text-sm font-semibold text-[#8A91A3]">{pastResults.length}</span>
                            </h2>
                            {pastResults.length === 0 ? (
                                <p className="rounded-[14px] border border-[#232733] bg-[#12141A] px-5 py-4 text-sm text-[#9AA1B2]">
                                    No past streams match “{filters.q}”.
                                </p>
                            ) : (
                                <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-5">
                                    {pastResults.map((item) => (
                                        <PastStreamCard key={item.key} item={item} />
                                    ))}
                                </div>
                            )}
                        </section>
                    )}
                </main>

            <Footer />
        </div>
    );
}
