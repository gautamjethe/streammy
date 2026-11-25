import React from 'react';
import { Link } from '@inertiajs/react';
import { Category } from '@/types';
import { Eye, Radio } from 'lucide-react';

interface CategoryCardProps {
    category: Category;
}

export default function CategoryCard({ category }: CategoryCardProps) {
    const viewersFormatted = (category.total_viewers ?? 0) >= 1000
        ? `${((category.total_viewers ?? 0) / 1000).toFixed(1)}K`
        : (category.total_viewers ?? 0).toString();

    return (
        <Link
            href={`/category/${category.slug}`}
            className="group block bg-white rounded-2xl border border-[#E9DDFB] overflow-hidden purple-shadow purple-shadow-hover transition-all duration-300"
        >
            {/* Thumbnail Area with Gradient fallback */}
            <div className="relative aspect-[3/4] w-full overflow-hidden bg-gradient-to-br from-[#7C3AED] to-[#C026D3]">
                <img
                    src={category.thumbnail_url || 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=400&auto=format&fit=crop&q=80'}
                    alt={category.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    loading="lazy"
                />

                {category.is_featured && (
                    <div className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md bg-white/90 backdrop-blur-sm text-[#7C3AED] text-[10px] font-extrabold uppercase shadow-sm">
                        Featured
                    </div>
                )}
            </div>

            {/* Info Area */}
            <div className="p-3.5">
                <h3 className="font-bold text-sm text-[#211533] group-hover:text-[#7C3AED] transition truncate">
                    {category.name}
                </h3>
                <div className="flex items-center justify-between text-xs text-[#746783] mt-1.5">
                    <span className="flex items-center gap-1 font-medium">
                        <Eye className="w-3.5 h-3.5 text-[#9333EA]" />
                        {viewersFormatted} viewers
                    </span>
                    <span className="flex items-center gap-1 font-medium text-[#16A34A]">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A]" />
                        {category.live_channels_count ?? 0} live
                    </span>
                </div>
            </div>
        </Link>
    );
}
