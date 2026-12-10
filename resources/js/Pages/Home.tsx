import { useState } from 'react';
import { Head, Link, usePage, router } from '@inertiajs/react';
import { Stream, Category, Channel, PageProps } from '@/types';
import Navbar from '@/Components/Navbar';
import Footer from '@/Components/Footer';
import { PastStreamCard, PastStreamItem } from '@/Components/VodCard';
import StreamCard from '@/Components/StreamCard';
import CategoryCard, { formatCount } from '@/Components/CategoryCard';
import FlashMessage from '@/Components/FlashMessage';
import { Radio } from 'lucide-react';

// A followed channel as the sidebar needs it (live ones first)
interface FollowedChannel extends Pick<Channel, 'id' | 'name' | 'slug' | 'avatar_url' | 'is_live'> {
    current_stream?: (Pick<Stream, 'id' | 'unique_id' | 'current_viewers' | 'is_live'> & { category?: Pick<Category, 'id' | 'name' | 'slug'> | null }) | null;
}

interface HomeProps {
    liveChannels?: Stream[];
    upcomingStreams?: Stream[];
    categories?: Category[];
    popularStreams?: Stream[];
    featuredCreators?: Channel[];
    featuredStream?: Stream | null;
    followedChannelIds?: number[];
    followedChannels?: FollowedChannel[];
    recommendedForYou?: Stream[];
    // Most viewed past broadcasts
    topPastStreams?: PastStreamItem[];
    // Legacy fallback props
    recommendedStreams?: Stream[];
    trendingCategories?: Category[];
    popularStreamers?: Channel[];
    recentlyStarted?: Stream[];
}

// Muted tints for letter avatars, picked from the channel name so a channel always gets the same one
const TINTS = ['#3B2F6B', '#1F3B4D', '#4A2E22', '#23402E', '#3F2438', '#1F2E4D'];
const tintFor = (name: string) => TINTS[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % TINTS.length];

function Avatar({ src, name, size = 32, offline = false }: { src?: string | null; name: string; size?: number; offline?: boolean }) {
    const style = { width: size, height: size };
    if (src) return <img src={src} alt="" style={style} className={`rounded-full object-cover shrink-0 ${offline ? 'opacity-50 grayscale' : ''}`} />;
    return (
        <span
            style={{ ...style, background: offline ? '#181B23' : tintFor(name), fontSize: size >= 40 ? 16 : 12 }}
            className={`rounded-full shrink-0 font-bold flex items-center justify-center ${offline ? 'text-[#8A91A3]' : 'text-[#ECEEF3]'}`}
        >
            {name.charAt(0).toUpperCase()}
        </span>
    );
}

function SectionHeader({ title, href, label }: { title: string; href?: string; label?: string }) {
    return (
        <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-lg font-bold tracking-[-0.01em] text-[#ECEEF3]">{title}</h2>
            {href && (
                <Link href={href} className="text-[13px] font-semibold text-[#C4B5FD] hover:text-[#DDD6FE]">
                    {label}
                </Link>
            )}
        </div>
    );
}

const RAIL_LABEL = 'mx-3 mb-2.5 text-[11px] font-bold tracking-[0.08em] uppercase text-[#8A91A3]';
const RAIL_ROW = 'flex items-center gap-2.5 px-3 py-2 rounded-[10px] hover:bg-[#14161D] transition-colors';
const STREAM_GRID = 'grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-5';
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
    topPastStreams = [],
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

    const liveFollowed = followedChannels.filter((c) => c.is_live);
    const offlineFollowed = followedChannels.filter((c) => !c.is_live);
    const featuredIsOwn = Boolean(featured && auth.user && String(featured.channel?.user_id) === String(auth.user.id));
    const featuredFollowed = Boolean(featured?.channel && followedIds.includes(featured.channel.id));
    const featuredSub = [featured?.category?.name, featured?.language].filter(Boolean).join(' · ');

    return (
        <div className="min-h-screen bg-[#0A0B0F] text-[#ECEEF3] text-sm flex flex-col font-sans">
            <Head title="StreamVerse - Live Streaming, Gaming & Creators" />
            <Navbar />
            <FlashMessage />

            <div className="flex-1 flex">
                {/* Left rail */}
                <aside className="hidden lg:block w-[248px] shrink-0 border-r border-[#1C1F28]">
                    <div className="sticky top-16 max-h-[calc(100vh-4rem)] overflow-y-auto px-3 py-5">
                        {auth.user ? (
                            <>
                                <p className={RAIL_LABEL}>Followed channels</p>
                                {followedChannels.length === 0 && (
                                    <p className="mx-3 text-[13px] text-[#8A91A3] leading-relaxed">
                                        Channels you follow show up here. <Link href="/browse" className="text-[#C4B5FD] hover:text-[#DDD6FE] font-semibold">Find channels</Link>
                                    </p>
                                )}
                                {liveFollowed.map((c) => (
                                    <Link key={c.id} href={c.current_stream?.unique_id ? `/stream/${c.current_stream.unique_id}` : `/channel/${c.slug}`} className={`${RAIL_ROW} text-[#ECEEF3] hover:text-[#ECEEF3]`}>
                                        <Avatar src={c.avatar_url} name={c.name} />
                                        <span className="flex-1 min-w-0">
                                            <span className="block font-semibold text-[13px] truncate">{c.name}</span>
                                            <span className="block text-xs text-[#8A91A3] truncate">{c.current_stream?.category?.name ?? 'Live'}</span>
                                        </span>
                                        <span className="text-xs text-[#C9CDD8] flex items-center gap-[5px]">
                                            <span className="w-[7px] h-[7px] rounded-full bg-[#EF4444]" />
                                            {formatCount(c.current_stream?.current_viewers ?? 0)}
                                        </span>
                                    </Link>
                                ))}
                                {offlineFollowed.length > 0 && (
                                    <>
                                        <p className={`${RAIL_LABEL} mt-[22px]`}>Offline</p>
                                        {offlineFollowed.map((c) => (
                                            <Link key={c.id} href={`/channel/${c.slug}`} className={`${RAIL_ROW} text-[#8A91A3] hover:text-[#C9CDD8]`}>
                                                <Avatar src={c.avatar_url} name={c.name} offline />
                                                <span className="text-[13px] font-semibold truncate">{c.name}</span>
                                            </Link>
                                        ))}
                                    </>
                                )}
                            </>
                        ) : (
                            <>
                                <p className={RAIL_LABEL}>Top creators</p>
                                {creatorsList.slice(0, 10).map((c) => (
                                    <Link key={c.id} href={`/channel/${c.slug}`} className={`${RAIL_ROW} text-[#ECEEF3] hover:text-[#ECEEF3]`}>
                                        <Avatar src={c.avatar_url} name={c.name} />
                                        <span className="flex-1 min-w-0">
                                            <span className="block font-semibold text-[13px] truncate">{c.name}</span>
                                            <span className="block text-xs text-[#8A91A3]">{formatCount(c.followers_count)} followers</span>
                                        </span>
                                        {c.is_live && <span className="w-[7px] h-[7px] rounded-full bg-[#EF4444]" title="Live" />}
                                    </Link>
                                ))}
                                <div className="mt-5 mx-3 p-4 rounded-xl border border-[#232733] bg-[#12141A]">
                                    <p className="font-bold text-[#ECEEF3]">Join StreamVerse</p>
                                    <p className="text-[13px] text-[#9AA1B2] mt-1 leading-relaxed">Follow channels, chat live and earn channel points.</p>
                                    <Link href="/register" className="mt-3 h-10 rounded-[10px] bg-[#7C3AED] hover:bg-[#6D28D9] text-white hover:text-white font-bold flex items-center justify-center transition">
                                        Sign up
                                    </Link>
                                </div>
                            </>
                        )}
                    </div>
                </aside>

                <main className="flex-1 min-w-0 px-4 sm:px-8 pt-7 pb-12">
                    <div className="max-w-[1160px] mx-auto flex flex-col gap-10">
                        {/* Featured live */}
                        {featured ? (
                            <section className="flex flex-wrap border border-[#232733] hover:border-[#353B4A] rounded-[14px] overflow-hidden bg-[#12141A] transition-colors">
                                <Link href={streamHref(featured)} className="flex-[3_1_480px] relative aspect-video bg-[#1A1430] block">
                                    {featured.thumbnail_url ? (
                                        <img src={featured.thumbnail_url} alt="" className="absolute inset-0 w-full h-full object-cover" />
                                    ) : (
                                        <svg className="absolute inset-0 w-full h-full" viewBox="0 0 160 90" preserveAspectRatio="none" aria-hidden="true">
                                            <path d="M0 70 L40 52 L70 60 L110 30 L160 44 L160 90 L0 90Z" fill="#241B44" />
                                            <path d="M0 80 L50 66 L90 74 L130 54 L160 62 L160 90 L0 90Z" fill="#2E2357" />
                                        </svg>
                                    )}
                                    <span className="absolute top-3.5 left-3.5 bg-[#DC2626] text-white text-[11px] font-extrabold tracking-[0.06em] px-2 py-1 rounded-md">LIVE</span>
                                    <span className="absolute bottom-3.5 left-3.5 bg-[rgba(10,11,15,0.8)] text-[#ECEEF3] text-xs font-semibold px-2 py-1 rounded-md">
                                        {formatCount(featured.current_viewers)} watching
                                    </span>
                                </Link>
                                <div className="flex-[2_1_300px] p-7 flex flex-col gap-3.5 min-w-0">
                                    <span className="text-xs font-bold text-[#A78BFA] tracking-[0.06em] uppercase">Featured live</span>
                                    <Link href={`/channel/${featured.channel?.slug}`} className="flex items-center gap-3 text-[#ECEEF3] hover:text-[#ECEEF3] w-fit">
                                        <Avatar src={featured.channel?.avatar_url} name={featured.channel?.name ?? '?'} size={44} />
                                        <span>
                                            <span className="block font-bold text-[15px]">{featured.channel?.name}</span>
                                            {featuredSub && <span className="block text-[13px] text-[#8A91A3]">{featuredSub}</span>}
                                        </span>
                                    </Link>
                                    <h1 className="text-[26px] leading-[1.25] font-extrabold tracking-[-0.02em] line-clamp-3">{featured.title}</h1>
                                    {(featured.tags?.length ?? 0) > 0 && (
                                        <div className="flex gap-1.5 flex-wrap">
                                            {featured.tags.slice(0, 4).map((tag) => (
                                                <span key={tag} className="text-xs font-semibold text-[#C9CDD8] bg-[#1C2029] rounded-full px-2.5 py-1">{tag}</span>
                                            ))}
                                        </div>
                                    )}
                                    <div className="flex gap-2.5 mt-auto pt-1 flex-wrap">
                                        <Link href={streamHref(featured)} className="h-11 px-[22px] rounded-[10px] bg-[#7C3AED] hover:bg-[#6D28D9] text-white hover:text-white font-bold flex items-center gap-2 transition">
                                            <svg width="14" height="14" viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M7 4v16l13-8z" /></svg>
                                            Watch now
                                        </Link>
                                        {featured.channel?.id && !featuredIsOwn && (
                                            <button
                                                type="button"
                                                onClick={() => toggleFollow(featured.channel!.id)}
                                                aria-pressed={featuredFollowed}
                                                className={`h-11 px-[18px] rounded-[10px] border font-semibold flex items-center gap-2 transition ${
                                                    featuredFollowed ? 'border-[#7C3AED]/60 bg-[#2A2140] text-[#C4B5FD]' : 'border-[#2A2F3C] text-[#ECEEF3] hover:bg-[#181B23]'
                                                }`}
                                            >
                                                <svg width="15" height="15" viewBox="0 0 24 24" fill={featuredFollowed ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7Z" /></svg>
                                                {featuredFollowed ? 'Following' : 'Follow'}
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </section>
                        ) : (
                            <section className="border border-[#232733] rounded-[14px] bg-[#12141A] p-7 flex flex-col gap-3.5">
                                <span className="text-xs font-bold text-[#A78BFA] tracking-[0.06em] uppercase">Nobody is live right now</span>
                                <h1 className="text-[26px] leading-[1.25] font-extrabold tracking-[-0.02em]">Catch up on past broadcasts, or be the first to go live</h1>
                                <div className="flex gap-2.5 flex-wrap">
                                    <Link href="/browse" className="h-11 px-[22px] rounded-[10px] bg-[#7C3AED] hover:bg-[#6D28D9] text-white hover:text-white font-bold flex items-center transition">Browse</Link>
                                    <Link href={auth.user ? '/dashboard/create-stream' : '/register'} className="h-11 px-[18px] rounded-[10px] border border-[#2A2F3C] text-[#ECEEF3] hover:text-[#ECEEF3] hover:bg-[#181B23] font-semibold flex items-center gap-2 transition">
                                        <Radio className="w-4 h-4" /> Go live
                                    </Link>
                                </div>
                            </section>
                        )}

                        {gridStreams.length > 0 && (
                            <section className="flex flex-col gap-4">
                                <SectionHeader title={auth.user ? 'Live channels you might like' : 'Live now'} href="/browse" label="Show all" />
                                <div className={STREAM_GRID}>
                                    {gridStreams.slice(0, 8).map((s) => <StreamCard key={s.id} stream={s} />)}
                                </div>
                            </section>
                        )}

                        {recommendedForYou.length > 0 && (
                            <section className="flex flex-col gap-4">
                                <SectionHeader title="Recommended for you" />
                                <div className={STREAM_GRID}>
                                    {recommendedForYou.slice(0, 8).map((s) => <StreamCard key={s.id} stream={s} />)}
                                </div>
                            </section>
                        )}

                        {catList.length > 0 && (
                            <section className="flex flex-col gap-4">
                                <SectionHeader title="Top categories" href="/categories" label="Browse all" />
                                <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-4">
                                    {catList.slice(0, 6).map((c) => <CategoryCard key={c.id} category={c} />)}
                                </div>
                            </section>
                        )}

                        {(upcomingStreams?.length ?? 0) > 0 && (
                            <section className="flex flex-col gap-4">
                                <SectionHeader title="Coming up" />
                                <div className={STREAM_GRID}>
                                    {upcomingStreams!.slice(0, 4).map((s) => <StreamCard key={s.id} stream={s} />)}
                                </div>
                            </section>
                        )}

                        {popList.length > 0 && (
                            <section className="flex flex-col gap-4">
                                <SectionHeader title="Popular right now" href="/browse?sort=popular" label="Show all" />
                                <div className={STREAM_GRID}>
                                    {popList.slice(0, 8).map((s) => <StreamCard key={s.id} stream={s} />)}
                                </div>
                            </section>
                        )}

                        {topPastStreams.length > 0 && (
                            <section className="flex flex-col gap-4">
                                <SectionHeader title="Top past streams" />
                                <div className={STREAM_GRID}>
                                    {topPastStreams.slice(0, 8).map((item) => <PastStreamCard key={item.key} item={item} />)}
                                </div>
                            </section>
                        )}
                    </div>
                </main>
            </div>

            <Footer />
        </div>
    );
}
