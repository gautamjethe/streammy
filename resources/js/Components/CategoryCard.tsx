import React from 'react';
import { Link } from '@inertiajs/react';
import { Category } from '@/types';
import { Gamepad2 } from 'lucide-react';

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
        ? `${formatCount(viewers)} viewers`
        : live > 0
            ? `${formatCount(live)} live`
            : 'No one live yet';

    return (
        <Link href={`/category/${category.slug}`} className="group block">
            <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl bg-[#181B23] border border-[#232733] group-hover:border-[#7C3AED] transition-colors">
                {category.thumbnail_url ? (
                    <img
                        src={category.thumbnail_url}
                        alt={category.name}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                        loading="lazy"
                    />
                ) : (
                    <div className="w-full h-full flex items-center justify-center">
                        <Gamepad2 className="w-10 h-10 text-[#3A3F4E]" />
                    </div>
                )}
            </div>
            <h3 className="mt-2 font-semibold text-sm text-[#ECEEF3] group-hover:text-[#A78BFA] transition truncate">
                {category.name}
            </h3>
            <p className="text-xs text-[#8A91A3] mt-0.5">{meta}</p>
        </Link>
    );
}
