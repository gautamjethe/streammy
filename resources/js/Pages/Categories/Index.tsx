import React, { useState } from 'react';
import { Head } from '@inertiajs/react';
import { Category } from '@/types';
import Navbar from '@/Components/Navbar';
import Footer from '@/Components/Footer';
import CategoryCard from '@/Components/CategoryCard';
import FlashMessage from '@/Components/FlashMessage';
import { Grid, Search } from 'lucide-react';

interface CategoriesProps {
    categories: Category[];
}

export default function CategoriesIndex({ categories }: CategoriesProps) {
    const [searchQuery, setSearchQuery] = useState('');

    const filtered = categories.filter((c) =>
        c.name.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <div className="min-h-screen bg-[#0D0F14] text-[#ECEEF3] flex flex-col font-sans">
            <Head title="Categories" />
            <Navbar />
            <FlashMessage />

            <main className="flex-1 px-4 sm:px-8 pt-7 pb-12 w-full max-w-[1224px] mx-auto space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <div>
                                <h1 className="text-[26px] font-extrabold tracking-[-0.02em] text-[#ECEEF3]">Categories</h1>
                                <p className="mt-1.5 text-sm text-[#9AA1B2]">
                                    Browse games, topics and creative activities
                                </p>
                            </div>
                        </div>

                        <div className="relative w-full sm:w-72">
                            <input
                                type="text"
                                placeholder="Search categories..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full pl-9 pr-4 py-2 text-xs bg-[#12141A] border border-[#232733] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#7C3AED]"
                            />
                            <Search className="w-4 h-4 text-[#8A91A3] absolute left-3 top-1/2 -translate-y-1/2" />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 2xl:grid-cols-8 gap-4">
                        {filtered.map((category) => (
                            <CategoryCard key={category.id} category={category} />
                        ))}
                    </div>
                </main>

            <Footer />
        </div>
    );
}
