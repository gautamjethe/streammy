import React from 'react';
import { Head, useForm } from '@inertiajs/react';
import AdminLayout from '@/Components/AdminLayout';
import { Settings, Save } from 'lucide-react';

interface AdminSettingsProps {
    settings: {
        site_name?: string;
        registration_enabled?: string;
        max_concurrent_streams?: string;
        max_recording_duration?: string;
        default_recording_policy?: string;
        max_upload_size_mb?: string;
        maintenance_mode?: string;
        require_admin_two_factor?: string;
    };
}

export default function AdminSettings({ settings }: AdminSettingsProps) {
    const { data, setData, post, processing } = useForm({
        site_name: settings.site_name || 'StreamVerse',
        registration_enabled: (settings.registration_enabled ?? '1') === '1',
        max_concurrent_streams: parseInt(settings.max_concurrent_streams || '100'),
        max_recording_duration: parseInt(settings.max_recording_duration || '480'),
        default_recording_policy: settings.default_recording_policy || '1080p_only',
        max_upload_size_mb: parseInt(settings.max_upload_size_mb || '25'),
        maintenance_mode: settings.maintenance_mode === '1',
        require_admin_two_factor: settings.require_admin_two_factor === '1',
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/admin/settings');
    };

    return (
        <AdminLayout title="Global Platform Settings">
            <Head title="Admin - Settings" />

            <div className="bg-white rounded-3xl border border-[#E9DDFB] p-6 md:p-8 shadow-sm max-w-3xl space-y-6">
                <div className="flex items-center gap-3 pb-4 border-b border-[#F5F0FF]">
                    <div className="p-2.5 rounded-xl bg-[#EDE3FF] text-[#7C3AED]">
                        <Settings className="w-5 h-5" />
                    </div>
                    <div>
                        <h2 className="text-lg font-extrabold text-[#211533]">Platform Parameters</h2>
                        <p className="text-xs text-[#746783]">Configure site settings, streaming limits and storage retention policies.</p>
                    </div>
                </div>

                <form onSubmit={submit} className="space-y-4 text-xs">
                    <div>
                        <label className="block font-bold text-[#211533] uppercase mb-1">Site Brand Name</label>
                        <input
                            type="text"
                            value={data.site_name}
                            onChange={(e) => setData('site_name', e.target.value)}
                            className="w-full px-3.5 py-2.5 bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl font-semibold"
                            required
                        />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block font-bold text-[#211533] uppercase mb-1">Max Concurrent Streams</label>
                            <input
                                type="number"
                                value={data.max_concurrent_streams}
                                onChange={(e) => setData('max_concurrent_streams', parseInt(e.target.value))}
                                className="w-full px-3.5 py-2.5 bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl font-semibold"
                                min={1}
                            />
                        </div>

                        <div>
                            <label className="block font-bold text-[#211533] uppercase mb-1">Max Recording Duration (Minutes)</label>
                            <input
                                type="number"
                                value={data.max_recording_duration}
                                onChange={(e) => setData('max_recording_duration', parseInt(e.target.value))}
                                className="w-full px-3.5 py-2.5 bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl font-semibold"
                                min={10}
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block font-bold text-[#211533] uppercase mb-1">Default Recording Policy</label>
                        <input
                            type="text"
                            value={data.default_recording_policy}
                            onChange={(e) => setData('default_recording_policy', e.target.value)}
                            className="w-full px-3.5 py-2.5 bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl font-semibold font-mono"
                        />
                    </div>

                    <div className="space-y-2 pt-2 border-t border-[#F5F0FF]">
                        <label className="flex items-center gap-2 cursor-pointer font-bold text-[#211533]">
                            <input
                                type="checkbox"
                                checked={data.registration_enabled}
                                onChange={(e) => setData('registration_enabled', e.target.checked)}
                                className="rounded text-[#7C3AED]"
                            />
                            <span>Allow New User Registrations</span>
                        </label>

                        <label className="flex items-center gap-2 cursor-pointer font-bold text-[#EF4444]">
                            <input
                                type="checkbox"
                                checked={data.maintenance_mode}
                                onChange={(e) => setData('maintenance_mode', e.target.checked)}
                                className="rounded text-[#EF4444]"
                            />
                            <span>Enable Platform Maintenance Mode</span>
                        </label>

                        <label className="flex items-start gap-2 cursor-pointer font-bold text-[#211533]">
                            <input
                                type="checkbox"
                                checked={data.require_admin_two_factor}
                                onChange={(e) => setData('require_admin_two_factor', e.target.checked)}
                                className="rounded text-[#7C3AED] mt-0.5"
                            />
                            <span>
                                Require two-factor login for all admins
                                <span className="block font-medium text-[#746783]">
                                    Admins without it are sent to their profile to set it up before they can open the admin panel. Turn it on for your own account first.
                                </span>
                            </span>
                        </label>
                    </div>

                    <div className="pt-4 flex justify-end">
                        <button
                            type="submit"
                            disabled={processing}
                            className="flex items-center gap-2 px-6 py-2.5 bg-gradient-primary text-white font-bold rounded-xl shadow-md hover:opacity-95 disabled:opacity-50"
                        >
                            <Save className="w-4 h-4" />
                            <span>Save Platform Settings</span>
                        </button>
                    </div>
                </form>
            </div>
        </AdminLayout>
    );
}
