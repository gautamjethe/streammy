import React, { useState, useEffect } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { Stream, Category } from '@/types';
import Navbar from '@/Components/Navbar';
import Footer from '@/Components/Footer';
import StreamCard from '@/Components/StreamCard';
import FlashMessage from '@/Components/FlashMessage';
import { Compass, Filter, Search } from 'lucide-react';

interface BrowseProps {
    streams: {
        data: Stream[];
        links: any[];
        current_page: number;
        last_page: number;
        total: number;
    };
    categories: Category[];
    filters: {
        category?: string;
        language?: string;
        sort?: string;
        q?: string;
    };
}

export default function Browse({ streams, categories, filters }: BrowseProps) {
    const [categoryFilter, setCategoryFilter] = useState(filters.category || '');
    const [languageFilter, setLanguageFilter] = useState(filters.language || '');
    const [sortFilter, setSortFilter] = useState(filters.sort || 'viewers');
    const [searchQuery, setSearchQuery] = useState(filters.q || '');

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
            },
            { preserveState: true }
        );
    };

    return (
        <div className="min-h-screen bg-[#FAF8FF] text-[#211533] flex flex-col font-sans">
            <Head title="Browse Live Streams" />
            <Navbar />
            <FlashMessage />

            <main className="flex-1 p-4 md:p-8 w-full max-w-[1920px] mx-auto space-y-6">
                    {/* Header */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <div className="p-2.5 rounded-2xl bg-gradient-primary text-white shadow-md shadow-[#7C3AED]/20">
                                <Compass className="w-6 h-6" />
                            </div>
                            <div>
                                <h1 className="text-2xl font-extrabold text-[#211533]">Browse All Streams</h1>
                                <p className="text-xs text-[#746783]">
                                    {streams.total} live channels broadcasting right now
                                </p>
                            </div>
                        </div>

                        {/* Search in Browse */}
                        <div className="relative w-full sm:w-72">
                            <input
                                type="text"
                                placeholder="Search channels & titles..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && applyFilters({ q: searchQuery })}
                                className="w-full pl-9 pr-4 py-2 text-xs bg-white border border-[#E9DDFB] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#7C3AED]"
                            />
                            <Search className="w-4 h-4 text-[#9B91A7] absolute left-3 top-1/2 -translate-y-1/2" />
                        </div>
                    </div>

                    {/* Filter Bar */}
                    <div className="bg-white p-4 rounded-2xl border border-[#E9DDFB] shadow-sm flex flex-wrap items-center gap-4">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-[#746783] uppercase tracking-wider">
                            <Filter className="w-4 h-4 text-[#7C3AED]" />
                            <span>Filters:</span>
                        </div>

                        {/* Category Dropdown */}
                        <select
                            value={categoryFilter}
                            onChange={(e) => {
                                setCategoryFilter(e.target.value);
                                applyFilters({ category: e.target.value });
                            }}
                            className="text-xs bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl px-3 py-2 font-medium focus:outline-none focus:ring-2 focus:ring-[#7C3AED]"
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
                            className="text-xs bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl px-3 py-2 font-medium focus:outline-none focus:ring-2 focus:ring-[#7C3AED]"
                        >
                            <option value="">All Languages</option>
                            <option value="en">English (EN)</option>
                            <option value="es">Spanish (ES)</option>
                            <option value="de">German (DE)</option>
                            <option value="fr">French (FR)</option>
                            <option value="ja">Japanese (JA)</option>
                        </select>

                        {/* Sort */}
                        <div className="ml-auto flex items-center gap-2">
                            <span className="text-xs font-semibold text-[#746783]">Sort by:</span>
                            <select
                                value={sortFilter}
                                onChange={(e) => {
                                    setSortFilter(e.target.value);
                                    applyFilters({ sort: e.target.value });
                                }}
                                className="text-xs bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl px-3 py-2 font-semibold text-[#7C3AED] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]"
                            >
                                <option value="viewers">Viewers (High to Low)</option>
                                <option value="newest">Recently Started</option>
                            </select>
                        </div>
                    </div>

                    {/* Streams Grid */}
                    {streams.data.length === 0 ? (
                        <div className="bg-white rounded-3xl border border-[#E9DDFB] p-12 text-center max-w-lg mx-auto space-y-3">
                            <Compass className="w-12 h-12 text-[#C084FC] mx-auto stroke-1" />
                            <h3 className="font-extrabold text-lg text-[#211533]">No live streams match your filter</h3>
                            <p className="text-xs text-[#746783]">
                                Try clearing the category or language filter to discover other live creators.
                            </p>
                            <button
                                onClick={() => {
                                    setCategoryFilter('');
                                    setLanguageFilter('');
                                    setSearchQuery('');
                                    applyFilters({ category: '', language: '', q: '' });
                                }}
                                className="px-4 py-2 bg-gradient-primary text-white text-xs font-bold rounded-xl shadow-md"
                            >
                                Reset Filters
                            </button>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5 gap-5">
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
                                            ? 'bg-gradient-primary text-white shadow-md shadow-[#7C3AED]/25'
                                            : link.url
                                            ? 'bg-white text-[#746783] border border-[#E9DDFB] hover:bg-[#F5F0FF]'
                                            : 'bg-white/50 text-[#9B91A7] cursor-not-allowed border border-[#E9DDFB]'
                                    }`}
                                />
                            ))}
                        </div>
                    )}
                </main>

            <Footer />
        </div>
    );
}
