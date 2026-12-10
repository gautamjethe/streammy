import React from 'react';
import { Head, Link } from '@inertiajs/react';
import { Channel } from '@/types';
import DashboardLayout from '@/Components/DashboardLayout';
import { Users, Heart } from 'lucide-react';

interface FollowersProps {
    channel: Channel;
    followers: {
        data: Array<{
            id: number;
            name: string;
            username: string;
            avatar_url: string | null;
            followed_at: string;
        }>;
        links: any[];
        total: number;
    };
}

export default function Followers({ channel, followers }: FollowersProps) {
    return (
        <DashboardLayout title="Followers Community">
            <Head title="Channel Followers" />

            <div className="space-y-6 max-w-4xl">
                <div className="bg-[#12141A] rounded-2xl border border-[#232733] p-6 shadow-sm flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-xl bg-[#2A2140] text-[#A78BFA]">
                            <Users className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-lg font-bold text-[#ECEEF3]">Followers ({followers.total})</h2>
                            <p className="text-xs text-[#9AA1B2]">Viewers who subscribed to notifications for @{channel.slug}.</p>
                        </div>
                    </div>
                </div>

                <div className="bg-[#12141A] rounded-2xl border border-[#232733] shadow-sm divide-y divide-[#1C1F28] overflow-hidden">
                    {followers.data.length === 0 ? (
                        <div className="p-8 text-center text-xs text-[#8A91A3]">
                            No followers yet. Promote your channel stream link on social media!
                        </div>
                    ) : (
                        followers.data.map((f) => (
                            <div key={f.id} className="p-4 flex items-center justify-between hover:bg-[#0D0F14] transition">
                                <div className="flex items-center gap-3">
                                    <img
                                        src={f.avatar_url || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&auto=format&fit=crop&q=80'}
                                        alt={f.name}
                                        className="w-10 h-10 rounded-full object-cover ring-2 ring-[#232733]"
                                    />
                                    <div>
                                        <h4 className="font-bold text-xs text-[#ECEEF3]">{f.name}</h4>
                                        <p className="text-[11px] text-[#9AA1B2]">@{f.username}</p>
                                    </div>
                                </div>
                                <span className="text-[11px] text-[#8A91A3]">
                                    Followed on {new Date(f.followed_at).toLocaleDateString()}
                                </span>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </DashboardLayout>
    );
}
