import React from 'react';
import { Link } from '@inertiajs/react';
import { Category } from '@/types';
import { Gamepad2, Trophy, Headphones, MessageSquare, Flame } from 'lucide-react';

interface CategoryCardProps {
    category: Category;
    variant?: 'gradient' | 'card';
}

export default function CategoryCard({ category, variant = 'gradient' }: CategoryCardProps) {
    // Dynamic styling based on category slug
    const getCategoryDetails = (slug: string) => {
        switch (slug.toLowerCase()) {
            case 'gaming':
                return {
                    icon: <Gamepad2 className="w-8 h-8 text-white/90" />,
                    bgGradient: 'bg-gradient-to-r from-[#7C3AED] to-[#9333EA]',
                    liveCount: category.live_channels_count ? `${(category.live_channels_count / 1000).toFixed(1)}K` : '12.5K',
                };
            case 'esports':
                return {
                    icon: <Trophy className="w-8 h-8 text-white/90" />,
                    bgGradient: 'bg-gradient-to-r from-[#F43F5E] via-[#E11D48] to-[#9333EA]',
                    liveCount: category.live_channels_count ? `${(category.live_channels_count / 1000).toFixed(1)}K` : '8.2K',
                };
            case 'music':
            case 'music-live-beats':
                return {
                    icon: <Headphones className="w-8 h-8 text-white/90" />,
                    bgGradient: 'bg-gradient-to-r from-[#3B82F6] via-[#6366F1] to-[#7C3AED]',
                    liveCount: category.live_channels_count ? `${(category.live_channels_count / 1000).toFixed(1)}K` : '6.7K',
                };
            case 'just-chatting':
                return {
                    icon: <MessageSquare className="w-8 h-8 text-white/90" />,
                    bgGradient: 'bg-gradient-to-r from-[#A855F7] to-[#7C3AED]',
                    liveCount: category.live_channels_count ? `${(category.live_channels_count / 1000).toFixed(1)}K` : '9.1K',
                };
            default:
                return {
                    icon: <Gamepad2 className="w-8 h-8 text-white/90" />,
                    bgGradient: 'bg-gradient-to-r from-[#8B5CF6] to-[#6D28D9]',
                    liveCount: category.live_channels_count ? `${(category.live_channels_count / 1000).toFixed(1)}K` : '5.4K',
                };
        }
    };

    const details = getCategoryDetails(category.slug);

    if (variant === 'gradient') {
        return (
            <Link
                href={`/category/${category.slug}`}
                className={`group relative overflow-hidden rounded-2xl ${details.bgGradient} p-4 text-white shadow-md hover:shadow-xl hover:scale-[1.02] transition-all duration-300 flex items-center gap-3`}
            >
                {/* Left Large Icon */}
                <div className="shrink-0 group-hover:scale-110 transition-transform duration-300">
                    {details.icon}
                </div>

                {/* Text Information */}
                <div className="min-w-0">
                    <h3 className="font-extrabold text-sm md:text-base text-white truncate leading-tight">
                        {category.name}
                    </h3>
                    <p className="text-xs text-[#EDE3FF]/90 font-medium mt-0.5">
                        {details.liveCount} live
                    </p>
                </div>

                {/* Subtle shine/glow effect on hover */}
                <div className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
            </Link>
        );
    }

    // Standard card layout for full categories directory
    return (
        <Link
            href={`/category/${category.slug}`}
            className="group block bg-white rounded-2xl border border-[#E9DDFB] overflow-hidden hover:shadow-md hover:border-[#C084FC] transition-all duration-300"
        >
            <div className="relative aspect-[3/4] w-full overflow-hidden bg-gradient-to-br from-[#7C3AED] to-[#C026D3]">
                <img
                    src={category.thumbnail_url || 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=400&auto=format&fit=crop&q=80'}
                    alt={category.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    loading="lazy"
                />
            </div>
            <div className="p-3">
                <h3 className="font-bold text-sm text-[#211533] group-hover:text-[#7C3AED] transition truncate">
                    {category.name}
                </h3>
                <p className="text-xs text-[#746783] mt-1">
                    {details.liveCount} live
                </p>
            </div>
        </Link>
    );
}
