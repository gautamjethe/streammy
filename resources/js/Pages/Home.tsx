import React, { useState } from 'react';
import { Head, Link, usePage, router } from '@inertiajs/react';
import { Stream, Category, Channel, PageProps } from '@/types';
import Navbar from '@/Components/Navbar';
import Footer from '@/Components/Footer';
import StreamCard from '@/Components/StreamCard';
import CategoryCard, { formatCount } from '@/Components/CategoryCard';
import FlashMessage from '@/Components/FlashMessage';
import { Play, Radio, Eye, Heart, ChevronRight, Compass } from 'lucide-react';

// A followed channel as the sidebar needs it (live ones first)
interface FollowedChannel extends Pick<Channel, 'id' | 'name' | 'slug' | 'avatar_url' | 'is_live'> {
    current_stream?: (Pick<Stream, 'id' | 'unique_id' | 'current_viewers' | 'is_live'> & { category?: Pick<Category, 'id' | 'name' | 'slug'> | null }) | null;
}

interface HomeProps {
    liveChannels?: Stream[];
    // Scheduled streams that have not gone live yet (soonest first)
    upcomingStreams?: Stream[];
    categories?: Category[];
    popularStreams?: Stream[];
    featuredCreators?: Channel[];
    featuredStream?: Stream | null;
    // Channel IDs the logged-in viewer already follows
    followedChannelIds?: number[];
    // Channels the logged-in viewer follows, for the left sidebar
    followedChannels?: FollowedChannel[];
    // Live streams picked for the logged-in viewer, each with a recommendation_reason
    recommendedForYou?: Stream[];
    // Legacy fallback props
    recommendedStreams?: Stream[];
    trendingCategories?: Category[];
    popularStreamers?: Channel[];
    recentlyStarted?: Stream[];
}

function Avatar({ src, name, size = 'w-8 h-8', live = false }: { src?: string | null; name: string; size?: string; live?: boolean }) {
    const ring = live ? 'ring-2 ring-[#DC2626] ring-offset-2 ring-offset-[#12141A]' : '';
    return src ? (
        <img src={src} alt={name} className={`${size} rounded-full object-cover shrink-0 ${ring}`} />
    ) : (
        <span className={`${size} rounded-full shrink-0 bg-[#2A2140] text-[#C4B5FD] text-xs font-bold flex items-center justify-center ${ring}`}>
            {name.charAt(0).toUpperCase()}
        </span>
    );
}

function SectionHeader({ title, href, linkLabel = 'View all' }: { title: string; href?: string; linkLabel?: string }) {
    return (
        <div className="flex items-end justify-between mb-4">
            <h2 className="text-lg font-semibold tracking-tight text-[#ECEEF3]">{title}</h2>
            {href && (
                <Link href={href} className="text-sm font-medium text-[#A78BFA] hover:text-[#C4B5FD] flex items-center gap-0.5 transition">
                    {linkLabel}
                    <ChevronRight className="w-4 h-4" />
                </Link>
            )}
        </div>
    );
}

const streamHref = (s: Stream) => (s.unique_id ? `/stream/${s.unique_id}` : `/stream/${s.channel?.slug ?? s.id}`);

export default function Home({
    liveChannels,
    upcomingStreams,
    categories,
    popularStreams,
    featuredCreators,
    featuredStream,
    followedChannelIds,
    followedChannels = [],
    recommendedForYou = [],
    recommendedStreams,
    trendingCategories,
    popularStreamers,
}: HomeProps) {
    const { auth } = usePage<PageProps>().props;

    const streamsList = liveChannels || recommendedStreams || [];
    const catList = categories || trendingCategories || [];
    const creatorsList = featuredCreators || popularStreamers || [];
    const featured = featuredStream ?? streamsList[0] ?? null;

    // The live grid skips the featured stream; popular skips both
    const gridStreams = streamsList.filter((s) => s.id !== featured?.id);
    const shownIds = new Set([featured?.id, ...gridStreams.slice(0, 8).map((s) => s.id)]);
    const popList = (popularStreams || []).filter((s) => !shownIds.has(s.id));

    const [followedIds, setFollowedIds] = useState<number[]>(followedChannelIds ?? []);
    const toggleFollow = (channelId: number) => {
        if (!auth.user) {
            router.get('/login');
            return;
        }
        setFollowedIds((ids) => (ids.includes(channelId) ? ids.filter((id) => id !== channelId) : [...ids, channelId]));
        router.post(`/channel/${channelId}/follow`, {}, { preserveScroll: true, preserveState: true });
    };
    const follows = (s: Stream) => followedIds.includes(s.channel?.id ?? -1);

    const liveFollowed = followedChannels.filter((c) => c.is_live);
    const offlineFollowed = followedChannels.filter((c) => !c.is_live);
    const featuredIsOwn = Boolean(featured && auth.user && String(featured.channel?.user_id) === String(auth.user.id));
    const featuredFollowed = Boolean(featured?.channel && followedIds.includes(featured.channel.id));

    return (
        <div className="min-h-screen bg-[#0A0B0F] text-[#ECEEF3] flex flex-col font-sans">
            <Head title="StreamVerse - Live Streaming, Gaming & Creators" />
            <Navbar />
            <FlashMessage />

            <div className="flex-1 w-full max-w-[1920px] mx-auto flex">
                {/* Left rail: followed channels (signed in) or top creators (guests) */}
                <aside className="hidden lg:block w-[240px] shrink-0 border-r border-[#232733] bg-[#0D0F14]">
                    <div className="sticky top-16 max-h-[calc(100vh-4rem)] overflow-y-auto px-3 py-5">
                        {auth.user ? (
                            <>
                                <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-[#8A91A3] mb-2">Followed channels</p>
                                {followedChannels.length === 0 && (
                                    <p className="px-2 text-xs text-[#8A91A3] leading-relaxed">
                                        Channels you follow show up here.{' '}
                                        <Link href="/browse" className="text-[#A78BFA] hover:text-[#C4B5FD]">Find someone to follow</Link>
                                    </p>
                                )}
                                <ul className="space-y-0.5">
                                    {liveFollowed.map((c) => (
                                        <li key={c.id}>
                                            <Link
                                                href={c.current_stream?.unique_id ? `/stream/${c.current_stream.unique_id}` : `/channel/${c.slug}`}
                                                className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-[#181B23] transition"
                                            >
                                                <Avatar src={c.avatar_url} name={c.name} />
                                                <span className="flex-1 min-w-0">
                                                    <span className="block text-sm font-medium text-[#ECEEF3] truncate">{c.name}</span>
                                                    <span className="block text-xs text-[#8A91A3] truncate">{c.current_stream?.category?.name ?? 'Live'}</span>
                                                </span>
                                                <span className="flex items-center gap-1 text-xs text-[#9AA1B2] shrink-0">
                                                    <span className="w-2 h-2 rounded-full bg-[#DC2626]" />
                                                    {formatCount(c.current_stream?.current_viewers ?? 0)}
                                                </span>
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                                {offlineFollowed.length > 0 && (
                                    <>
                                        <p className="px-2 mt-5 text-[11px] font-semibold uppercase tracking-wider text-[#8A91A3] mb-2">Offline</p>
                                        <ul className="space-y-0.5">
                                            {offlineFollowed.map((c) => (
                                                <li key={c.id}>
                                                    <Link href={`/channel/${c.slug}`} className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-[#181B23] transition">
                                                        <span className="opacity-60"><Avatar src={c.avatar_url} name={c.name} /></span>
                                                        <span className="text-sm text-[#9AA1B2] truncate">{c.name}</span>
                                                    </Link>
                                                </li>
                                            ))}
                                        </ul>
                                    </>
                                )}
                            </>
                        ) : (
                            <>
                                <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-[#8A91A3] mb-2">Top creators</p>
                                <ul className="space-y-0.5">
                                    {creatorsList.slice(0, 10).map((c) => (
                                        <li key={c.id}>
                                            <Link href={`/channel/${c.slug}`} className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-[#181B23] transition">
                                                <Avatar src={c.avatar_url} name={c.name} />
                                                <span className="flex-1 min-w-0">
                                                    <span className="block text-sm font-medium text-[#ECEEF3] truncate">{c.name}</span>
                                                    <span className="block text-xs text-[#8A91A3]">{formatCount(c.followers_count)} followers</span>
                                                </span>
                                                {c.is_live && <span className="w-2 h-2 rounded-full bg-[#DC2626] shrink-0" title="Live" />}
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                                <div className="mt-5 mx-2 p-3 rounded-xl border border-[#232733] bg-[#12141A]">
                                    <p className="text-sm font-semibold text-[#ECEEF3]">Join StreamVerse</p>
                                    <p className="text-xs text-[#8A91A3] mt-1 leading-relaxed">Follow channels, chat live and earn channel points.</p>
                                    <Link href="/register" className="mt-3 block text-center text-sm font-semibold bg-[#7C3AED] hover:bg-[#6D28D9] text-white rounded-lg py-1.5 transition">
                                        Sign up
                                    </Link>
                                </div>
                            </>
                        )}
                    </div>
                </aside>

                <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-6 space-y-10">
                    {/* Featured live */}
                    {featured ? (
                        <section className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] rounded-2xl overflow-hidden border border-[#232733] bg-[#12141A]">
                            <Link href={streamHref(featured)} className="relative aspect-video bg-[#0D0F14] group block">
                                {featured.thumbnail_url ? (
                                    <img src={featured.thumbnail_url} alt={featured.title} className="w-full h-full object-cover" loading="eager" />
                                ) : (
                                    <div className="w-full h-full flex items-center justify-center">
                                        <Radio className="w-12 h-12 text-[#3A3F4E]" />
                                    </div>
                                )}
                                <span className="absolute top-3 left-3 px-2 py-0.5 rounded bg-[#DC2626] text-white text-xs font-bold uppercase tracking-wide">Live</span>
                                <span className="absolute bottom-3 left-3 flex items-center gap-1 px-2 py-0.5 rounded bg-black/70 text-white text-xs font-medium">
                                    <Eye className="w-3.5 h-3.5" />
                                    {formatCount(featured.current_viewers)} {featured.current_viewers === 1 ? 'viewer' : 'viewers'}
                                </span>
                                <span className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/30">
                                    <span className="w-14 h-14 rounded-full bg-[#7C3AED] flex items-center justify-center">
                                        <Play className="w-6 h-6 text-white fill-white ml-0.5" />
                                    </span>
                                </span>
                            </Link>

                            <div className="p-6 lg:p-8 flex flex-col justify-center min-w-0">
                                <p className="text-xs font-semibold uppercase tracking-wider text-[#A78BFA]">Featured live</p>
                                <Link href={`/channel/${featured.channel?.slug}`} className="mt-4 flex items-center gap-3 group w-fit">
                                    <Avatar src={featured.channel?.avatar_url} name={featured.channel?.name ?? '?'} size="w-10 h-10" live />
                                    <span>
                                        <span className="block text-sm font-semibold text-[#ECEEF3] group-hover:text-[#A78BFA] transition">{featured.channel?.name}</span>
                                        {featured.category && <span className="block text-xs text-[#8A91A3]">{featured.category.name}</span>}
                                    </span>
                                </Link>
                                <h1 className="mt-4 text-2xl lg:text-[28px] font-semibold tracking-tight leading-tight text-[#ECEEF3] line-clamp-2">
                                    {featured.title}
                                </h1>
                                {(featured.tags?.length ?? 0) > 0 && (
                                    <div className="mt-3 flex flex-wrap gap-1.5">
                                        {featured.tags.slice(0, 4).map((tag) => (
                                            <span key={tag} className="text-xs text-[#9AA1B2] bg-[#181B23] border border-[#232733] rounded-full px-2.5 py-0.5">{tag}</span>
                                        ))}
                                    </div>
                                )}
                                <div className="mt-6 flex flex-wrap gap-2">
                                    <Link href={streamHref(featured)} className="inline-flex items-center gap-2 bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-sm font-semibold rounded-lg px-4 py-2 transition">
                                        <Play className="w-4 h-4 fill-white" />
                                        Watch now
                                    </Link>
                                    {featured.channel?.id && !featuredIsOwn && (
                                        <button
                                            type="button"
                                            onClick={() => toggleFollow(featured.channel!.id)}
                                            aria-pressed={featuredFollowed}
                                            className={`inline-flex items-center gap-2 text-sm font-semibold rounded-lg px-4 py-2 border transition ${
                                                featuredFollowed
                                                    ? 'bg-[#2A2140] border-[#7C3AED]/60 text-[#C4B5FD]'
                                                    : 'bg-[#181B23] border-[#2A2F3C] text-[#ECEEF3] hover:bg-[#1C1F28]'
                                            }`}
                                        >
                                            <Heart className={`w-4 h-4 ${featuredFollowed ? 'fill-[#C4B5FD]' : ''}`} />
                                            {featuredFollowed ? 'Following' : 'Follow'}
                                        </button>
                                    )}
                                </div>
                            </div>
                        </section>
                    ) : (
                        <section className="rounded-2xl border border-[#232733] bg-[#12141A] p-8 lg:p-10">
                            <p className="text-xs font-semibold uppercase tracking-wider text-[#A78BFA]">StreamVerse</p>
                            <h1 className="mt-3 text-2xl lg:text-3xl font-semibold tracking-tight text-[#ECEEF3]">Nobody is live right now</h1>
                            <p className="mt-2 text-sm text-[#9AA1B2] max-w-xl">
                                Catch up on past broadcasts, browse categories, or be the first to go live.
                            </p>
                            <div className="mt-6 flex flex-wrap gap-2">
                                <Link href="/browse" className="inline-flex items-center gap-2 bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-sm font-semibold rounded-lg px-4 py-2 transition">
                                    <Compass className="w-4 h-4" />
                                    Browse
                                </Link>
                                <Link href={auth.user ? '/dashboard' : '/register'} className="inline-flex items-center gap-2 bg-[#181B23] hover:bg-[#1C1F28] border border-[#2A2F3C] text-[#ECEEF3] text-sm font-semibold rounded-lg px-4 py-2 transition">
                                    <Radio className="w-4 h-4" />
                                    Start streaming
                                </Link>
                            </div>
                        </section>
                    )}

                    {/* Live grid */}
                    {gridStreams.length > 0 && (
                        <section>
                            <SectionHeader title={auth.user ? 'Live channels you might like' : 'Live now'} href="/browse" />
                            <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-x-4 gap-y-6">
                                {gridStreams.slice(0, 8).map((stream) => (
                                    <StreamCard key={stream.id} stream={stream} initiallyFollowed={follows(stream)} />
                                ))}
                            </div>
                        </section>
                    )}

                    {/* Personal picks */}
                    {recommendedForYou.length > 0 && (
                        <section>
                            <SectionHeader title="Recommended for you" />
                            <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-x-4 gap-y-6">
                                {recommendedForYou.slice(0, 8).map((stream) => (
                                    <div key={stream.id} className="min-w-0">
                                        <StreamCard stream={stream} initiallyFollowed={follows(stream)} />
                                        {stream.recommendation_reason && (
                                            <p className="mt-1.5 text-xs text-[#8A91A3] truncate pl-[46px]">{stream.recommendation_reason}</p>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </section>
                    )}

                    {/* Categories */}
                    {catList.length > 0 && (
                        <section>
                            <SectionHeader title="Top categories" href="/categories" />
                            <div className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-4">
                                {catList.slice(0, 8).map((cat) => (
                                    <CategoryCard key={cat.id} category={cat} />
                                ))}
                            </div>
                        </section>
                    )}

                    {/* Upcoming */}
                    {(upcomingStreams?.length ?? 0) > 0 && (
                        <section>
                            <SectionHeader title="Coming up" />
                            <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-x-4 gap-y-6">
                                {upcomingStreams!.slice(0, 4).map((stream) => (
                                    <StreamCard key={stream.id} stream={stream} initiallyFollowed={follows(stream)} />
                                ))}
                            </div>
                        </section>
                    )}

                    {/* Popular */}
                    {popList.length > 0 && (
                        <section>
                            <SectionHeader title="Popular right now" href="/browse?sort=popular" />
                            <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-x-4 gap-y-6">
                                {popList.slice(0, 8).map((stream) => (
                                    <StreamCard key={stream.id} stream={stream} initiallyFollowed={follows(stream)} />
                                ))}
                            </div>
                        </section>
                    )}
                </main>
            </div>

            <Footer />
        </div>
    );
}
