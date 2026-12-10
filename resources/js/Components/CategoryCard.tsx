import React from 'react';
import { Link } from '@inertiajs/react';
import { Category } from '@/types';

interface CategoryCardProps {
    category: Category;
    // Kept for backwards compatibility: both variants now render the same 3:4 tile
    variant?: 'gradient' | 'card';
}

export function formatCount(n: number): string {
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
    if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
    return String(n);
}

export default function CategoryCard({ category }: CategoryCardProps) {
    const viewers = category.total_viewers ?? 0;
    const live = category.live_channels_count ?? 0;
    const meta = viewers > 0
        ? `${formatCount(viewers)} watching`
        : live > 0
            ? `${formatCount(live)} live`
            : 'No one live yet';

    return (
        <Link href={`/category/${category.slug}`} className="group flex flex-col gap-2 text-[#ECEEF3] hover:text-[#ECEEF3]">
            <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl bg-[#1E1A2E] ring-1 ring-transparent group-hover:ring-[#353B4A] transition">
                {category.thumbnail_url ? (
                    <img
                        src={category.thumbnail_url}
                        alt={category.name}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                        loading="lazy"
                    />
                ) : (
                    <span className="absolute inset-0 flex items-end p-3 text-[22px] font-extrabold tracking-[-0.02em] text-[rgba(236,238,243,0.9)]">
                        {category.name.split(/\s+/).map((w) => w.charAt(0)).join('').slice(0, 3).toUpperCase()}
                    </span>
                )}
            </div>
            <span className="font-semibold text-sm truncate group-hover:text-[#C4B5FD] transition-colors">{category.name}</span>
            <span className="text-xs text-[#8A91A3] -mt-1">{meta}</span>
        </Link>
    );
}
