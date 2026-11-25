import React, { useState } from 'react';
import { Head } from '@inertiajs/react';
import { Category } from '@/types';
import Navbar from '@/Components/Navbar';
import Sidebar from '@/Components/Sidebar';
import Footer from '@/Components/Footer';
import CategoryCard from '@/Components/CategoryCard';
import FlashMessage from '@/Components/FlashMessage';
import { Grid, Search } from 'lucide-react';

interface CategoriesProps {
    categories: Category[];
}

export default function CategoriesIndex({ categories }: CategoriesProps) {
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');

    const filtered = categories.filter((c) =>
        c.name.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <div className="min-h-screen bg-[#FAF8FF] text-[#211533] flex flex-col font-sans">
            <Head title="Categories" />
            <Navbar onToggleSidebar={() => setSidebarCollapsed(!sidebarCollapsed)} />
            <FlashMessage />

            <div className="flex-1 flex">
                <Sidebar collapsed={sidebarCollapsed} />

                <main className="flex-1 p-4 md:p-8 max-w-7xl mx-auto w-full space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <div className="p-2.5 rounded-2xl bg-gradient-primary text-white shadow-md shadow-[#7C3AED]/20">
                                <Grid className="w-6 h-6" />
                            </div>
                            <div>
                                <h1 className="text-2xl font-extrabold text-[#211533]">All Categories</h1>
                                <p className="text-xs text-[#746783]">
                                    Browse games, topics, and creative activities
                                </p>
                            </div>
                        </div>

                        <div className="relative w-full sm:w-72">
                            <input
                                type="text"
                                placeholder="Search categories..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full pl-9 pr-4 py-2 text-xs bg-white border border-[#E9DDFB] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#7C3AED]"
                            />
                            <Search className="w-4 h-4 text-[#9B91A7] absolute left-3 top-1/2 -translate-y-1/2" />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                        {filtered.map((category) => (
                            <CategoryCard key={category.id} category={category} />
                        ))}
                    </div>
                </main>
            </div>

            <Footer />
        </div>
    );
}
