import React from 'react';
import { Head, useForm } from '@inertiajs/react';
import { User } from '@/types';
import DashboardLayout from '@/Components/DashboardLayout';
import ImageUploader from '@/Components/ImageUploader';
import TwoFactorSettings from '@/Components/TwoFactorSettings';
import NotificationSettings from '@/Components/NotificationSettings';
import { User as UserIcon, Lock, Save, Link as LinkIcon, Tv } from 'lucide-react';

interface ProfileEditProps {
    profileUser: User;
    recoveryCodesLeft: number | null;
    pushConfigured: boolean;
}

export default function ProfileEdit({ profileUser, recoveryCodesLeft, pushConfigured }: ProfileEditProps) {
    const channel = profileUser.channel;

    // Profile Details Form
    const profileForm = useForm({
        name: profileUser.name,
        bio: profileUser.bio || '',
        avatar_url: profileUser.avatar_url || '',
        banner_url: profileUser.banner_url || '',
        channel_title: channel?.title || '',
        channel_description: channel?.description || '',
        twitter: channel?.social_links?.twitter || '',
        discord: channel?.social_links?.discord || '',
        youtube: channel?.social_links?.youtube || '',
    });

    // Password Change Form
    const passwordForm = useForm({
        current_password: '',
        password: '',
        password_confirmation: '',
    });

    const handleProfileSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        profileForm.put('/profile');
    };

    const handlePasswordSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        passwordForm.put('/profile/password', {
            onSuccess: () => passwordForm.reset(),
        });
    };

    return (
        <DashboardLayout title="Account & Channel Settings">
            <Head title="Account Settings" />

            <div className="space-y-8 max-w-4xl">
                {/* Channel & Profile Info Card */}
                <div className="bg-white rounded-3xl border border-[#E9DDFB] p-6 md:p-8 shadow-sm space-y-6">
                    <div className="flex items-center gap-3 pb-4 border-b border-[#F5F0FF]">
                        <div className="p-2.5 rounded-xl bg-[#EDE3FF] text-[#7C3AED]">
                            <UserIcon className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-lg font-extrabold text-[#211533]">Profile & Channel Details</h2>
                            <p className="text-xs text-[#746783]">
                                Customise your public appearance across StreamVerse.
                            </p>
                        </div>
                    </div>

                    <form onSubmit={handleProfileSubmit} className="space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-bold text-[#211533] uppercase mb-1">
                                    Display Name
                                </label>
                                <input
                                    type="text"
                                    value={profileForm.data.name}
                                    onChange={(e) => profileForm.setData('name', e.target.value)}
                                    className="w-full px-3.5 py-2.5 text-xs bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl focus:ring-2 focus:ring-[#7C3AED]"
                                    required
                                />
                                {profileForm.errors.name && (
                                    <p className="text-[#EF4444] text-[11px] mt-1">{profileForm.errors.name}</p>
                                )}
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-[#211533] uppercase mb-1">
                                    Username (Read-only)
                                </label>
                                <input
                                    type="text"
                                    value={`@${profileUser.username}`}
                                    disabled
                                    className="w-full px-3.5 py-2.5 text-xs bg-[#F5F0FF] border border-[#E9DDFB] rounded-xl text-[#9B91A7] cursor-not-allowed"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-[#211533] uppercase mb-1">
                                Bio / Short About
                            </label>
                            <textarea
                                value={profileForm.data.bio}
                                onChange={(e) => profileForm.setData('bio', e.target.value)}
                                rows={2}
                                className="w-full px-3.5 py-2 text-xs bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl focus:ring-2 focus:ring-[#7C3AED]"
                                placeholder="Tell viewers a little about yourself..."
                            />
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                            <ImageUploader
                                label="Profile Avatar Photo"
                                value={profileForm.data.avatar_url}
                                onChange={(url) => profileForm.setData('avatar_url', url)}
                                type="avatar"
                                aspectRatio="square"
                                helperText="Upload a square JPEG/PNG avatar (max 10MB)"
                            />

                            <ImageUploader
                                label="Channel Banner Photo"
                                value={profileForm.data.banner_url}
                                onChange={(url) => profileForm.setData('banner_url', url)}
                                type="banner"
                                aspectRatio="banner"
                                helperText="Upload a wide banner image for your channel header (recommended 1920x480)"
                            />
                        </div>

                        {/* Social Links */}
                        <div className="pt-2 border-t border-[#F5F0FF] space-y-3">
                            <h3 className="text-xs font-bold text-[#211533] uppercase">Social Links</h3>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                <input
                                    type="url"
                                    placeholder="Twitter URL"
                                    value={profileForm.data.twitter}
                                    onChange={(e) => profileForm.setData('twitter', e.target.value)}
                                    className="px-3.5 py-2 text-xs bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl focus:ring-2 focus:ring-[#7C3AED]"
                                />
                                <input
                                    type="url"
                                    placeholder="Discord URL"
                                    value={profileForm.data.discord}
                                    onChange={(e) => profileForm.setData('discord', e.target.value)}
                                    className="px-3.5 py-2 text-xs bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl focus:ring-2 focus:ring-[#7C3AED]"
                                />
                                <input
                                    type="url"
                                    placeholder="YouTube URL"
                                    value={profileForm.data.youtube}
                                    onChange={(e) => profileForm.setData('youtube', e.target.value)}
                                    className="px-3.5 py-2 text-xs bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl focus:ring-2 focus:ring-[#7C3AED]"
                                />
                            </div>
                        </div>

                        <div className="pt-2 flex justify-end">
                            <button
                                type="submit"
                                disabled={profileForm.processing}
                                className="flex items-center gap-2 px-6 py-2.5 bg-gradient-primary text-white text-xs font-bold rounded-xl shadow-md shadow-[#7C3AED]/25 hover:opacity-95 disabled:opacity-50 transition"
                            >
                                <Save className="w-4 h-4" />
                                <span>Save Profile Changes</span>
                            </button>
                        </div>
                    </form>
                </div>

                {/* Password Change Card */}
                <div className="bg-white rounded-3xl border border-[#E9DDFB] p-6 md:p-8 shadow-sm space-y-6">
                    <div className="flex items-center gap-3 pb-4 border-b border-[#F5F0FF]">
                        <div className="p-2.5 rounded-xl bg-[#EDE3FF] text-[#7C3AED]">
                            <Lock className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-lg font-extrabold text-[#211533]">Change Password</h2>
                            <p className="text-xs text-[#746783]">Update your account security credentials.</p>
                        </div>
                    </div>

                    <form onSubmit={handlePasswordSubmit} className="space-y-4 max-w-md">
                        <div>
                            <label className="block text-xs font-bold text-[#211533] uppercase mb-1">
                                Current Password
                            </label>
                            <input
                                type="password"
                                value={passwordForm.data.current_password}
                                onChange={(e) => passwordForm.setData('current_password', e.target.value)}
                                className="w-full px-3.5 py-2.5 text-xs bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl focus:ring-2 focus:ring-[#7C3AED]"
                                required
                            />
                            {passwordForm.errors.current_password && (
                                <p className="text-[#EF4444] text-[11px] mt-1">{passwordForm.errors.current_password}</p>
                            )}
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-[#211533] uppercase mb-1">
                                New Password (min 8 chars)
                            </label>
                            <input
                                type="password"
                                value={passwordForm.data.password}
                                onChange={(e) => passwordForm.setData('password', e.target.value)}
                                className="w-full px-3.5 py-2.5 text-xs bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl focus:ring-2 focus:ring-[#7C3AED]"
                                required
                            />
                            {passwordForm.errors.password && (
                                <p className="text-[#EF4444] text-[11px] mt-1">{passwordForm.errors.password}</p>
                            )}
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-[#211533] uppercase mb-1">
                                Confirm New Password
                            </label>
                            <input
                                type="password"
                                value={passwordForm.data.password_confirmation}
                                onChange={(e) => passwordForm.setData('password_confirmation', e.target.value)}
                                className="w-full px-3.5 py-2.5 text-xs bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl focus:ring-2 focus:ring-[#7C3AED]"
                                required
                            />
                        </div>

                        <div className="pt-2">
                            <button
                                type="submit"
                                disabled={passwordForm.processing}
                                className="px-6 py-2.5 bg-gradient-primary text-white text-xs font-bold rounded-xl shadow-md shadow-[#7C3AED]/25 hover:opacity-95 disabled:opacity-50 transition"
                            >
                                Update Password
                            </button>
                        </div>
                    </form>
                </div>

                {/* Security: two-factor login */}
                <TwoFactorSettings enabled={Boolean(profileUser.two_factor_enabled)} recoveryCodesLeft={recoveryCodesLeft} />

                {/* Go-live alerts */}
                <NotificationSettings
                    notifyLiveEmail={profileUser.notify_live_email ?? true}
                    notifyLivePush={profileUser.notify_live_push ?? true}
                    pushConfigured={pushConfigured}
                />
            </div>
        </DashboardLayout>
    );
}
