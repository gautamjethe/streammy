import React from 'react';
import { Head, useForm } from '@inertiajs/react';
import { Category, Channel, Stream } from '@/types';
import DashboardLayout from '@/Components/DashboardLayout';
import { Video, Radio, Film, Save, Check } from 'lucide-react';

interface CreateStreamProps {
    channel: Channel;
    categories: Category[];
    activeStream: Stream | null;
}

export default function CreateStream({ channel, categories, activeStream }: CreateStreamProps) {
    const { data, setData, post, processing, errors } = useForm({
        title: activeStream?.title || channel?.title || '',
        category_id: activeStream?.category_id ? activeStream.category_id.toString() : '',
        description: activeStream?.description || channel?.description || '',
        language: activeStream?.language || 'en',
        tags: activeStream?.tags || ['Gaming', 'Competitive'],
        thumbnail_url: activeStream?.thumbnail_url || '',
        visibility: activeStream?.visibility || 'public',
        recording_enabled: activeStream ? activeStream.recording_enabled : true, // "Save past broadcast"
    });

    const [tagInput, setTagInput] = React.useState('');

    const handleAddTag = () => {
        if (tagInput.trim() && !data.tags.includes(tagInput.trim())) {
            setData('tags', [...data.tags, tagInput.trim()]);
            setTagInput('');
        }
    };

    const handleRemoveTag = (tagToRemove: string) => {
        setData('tags', data.tags.filter((t) => t !== tagToRemove));
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/dashboard/create-stream');
    };

    return (
        <DashboardLayout title="Create / Manage Stream">
            <Head title="Configure Stream" />

            <div className="max-w-3xl space-y-8">
                {/* Information Card */}
                <div className="bg-white rounded-3xl border border-[#E9DDFB] p-6 md:p-8 shadow-sm space-y-6">
                    <div className="flex items-center gap-3 pb-4 border-b border-[#F5F0FF]">
                        <div className="p-2.5 rounded-xl bg-[#EDE3FF] text-[#7C3AED]">
                            <Video className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-lg font-extrabold text-[#211533]">Stream Configuration</h2>
                            <p className="text-xs text-[#746783]">
                                Set the broadcast metadata and recording settings for your live session.
                            </p>
                        </div>
                    </div>

                    <form onSubmit={submit} className="space-y-5">
                        {/* Stream Title */}
                        <div>
                            <label className="block text-xs font-bold text-[#211533] uppercase mb-1">
                                Stream Title <span className="text-[#EF4444]">*</span>
                            </label>
                            <input
                                type="text"
                                value={data.title}
                                onChange={(e) => setData('title', e.target.value)}
                                placeholder="e.g. ROAD TO RADIANT | Solo Queue Valorant Grind"
                                className="w-full px-3.5 py-2.5 text-xs bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl focus:ring-2 focus:ring-[#7C3AED]"
                                required
                                maxLength={150}
                            />
                            {errors.title && (
                                <p className="text-[#EF4444] text-[11px] font-semibold mt-1">{errors.title}</p>
                            )}
                        </div>

                        {/* Category & Language */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-bold text-[#211533] uppercase mb-1">
                                    Category
                                </label>
                                <select
                                    value={data.category_id}
                                    onChange={(e) => setData('category_id', e.target.value)}
                                    className="w-full px-3.5 py-2.5 text-xs bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl focus:ring-2 focus:ring-[#7C3AED]"
                                >
                                    <option value="">Select a Category...</option>
                                    {categories.map((c) => (
                                        <option key={c.id} value={c.id}>
                                            {c.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-[#211533] uppercase mb-1">
                                    Primary Broadcast Language
                                </label>
                                <select
                                    value={data.language}
                                    onChange={(e) => setData('language', e.target.value)}
                                    className="w-full px-3.5 py-2.5 text-xs bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl focus:ring-2 focus:ring-[#7C3AED]"
                                >
                                    <option value="en">English (EN)</option>
                                    <option value="es">Spanish (ES)</option>
                                    <option value="de">German (DE)</option>
                                    <option value="fr">French (FR)</option>
                                    <option value="ja">Japanese (JA)</option>
                                </select>
                            </div>
                        </div>

                        {/* Stream Tags */}
                        <div>
                            <label className="block text-xs font-bold text-[#211533] uppercase mb-1">
                                Tags (Search keywords)
                            </label>
                            <div className="flex gap-2 mb-2">
                                <input
                                    type="text"
                                    value={tagInput}
                                    onChange={(e) => setTagInput(e.target.value)}
                                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddTag())}
                                    placeholder="Add a tag (e.g. Competitive, DropsEnabled)..."
                                    className="flex-1 px-3.5 py-2 text-xs bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl focus:ring-2 focus:ring-[#7C3AED]"
                                />
                                <button
                                    type="button"
                                    onClick={handleAddTag}
                                    className="px-4 py-2 bg-[#F5F0FF] text-[#7C3AED] border border-[#E9DDFB] hover:bg-[#EDE3FF] rounded-xl text-xs font-bold transition"
                                >
                                    Add Tag
                                </button>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                                {data.tags.map((tag) => (
                                    <span
                                        key={tag}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg bg-[#FAF8FF] text-[#7C3AED] border border-[#E9DDFB]"
                                    >
                                        {tag}
                                        <button
                                            type="button"
                                            onClick={() => handleRemoveTag(tag)}
                                            className="text-[#9B91A7] hover:text-[#EF4444]"
                                        >
                                            ×
                                        </button>
                                    </span>
                                ))}
                            </div>
                        </div>

                        {/* Stream Thumbnail URL */}
                        <div>
                            <label className="block text-xs font-bold text-[#211533] uppercase mb-1">
                                Custom Stream Thumbnail Image URL
                            </label>
                            <input
                                type="url"
                                value={data.thumbnail_url}
                                onChange={(e) => setData('thumbnail_url', e.target.value)}
                                placeholder="https://images.unsplash.com/photo-..."
                                className="w-full px-3.5 py-2.5 text-xs bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl focus:ring-2 focus:ring-[#7C3AED]"
                            />
                        </div>

                        {/* Stream Visibility */}
                        <div>
                            <label className="block text-xs font-bold text-[#211533] uppercase mb-1">
                                Visibility
                            </label>
                            <div className="grid grid-cols-3 gap-3">
                                {(['public', 'unlisted', 'private'] as const).map((vis) => (
                                    <label
                                        key={vis}
                                        className={`flex items-center justify-center p-3 rounded-xl border text-xs font-bold capitalize cursor-pointer transition ${
                                            data.visibility === vis
                                                ? 'bg-[#EDE3FF] text-[#7C3AED] border-[#7C3AED]'
                                                : 'bg-[#FAF8FF] text-[#746783] border-[#E9DDFB] hover:bg-white'
                                        }`}
                                    >
                                        <input
                                            type="radio"
                                            name="visibility"
                                            value={vis}
                                            checked={data.visibility === vis}
                                            onChange={() => setData('visibility', vis)}
                                            className="sr-only"
                                        />
                                        {vis}
                                    </label>
                                ))}
                            </div>
                        </div>

                        {/* RECORDING OPTION: "Save past broadcast" */}
                        <div className="p-4 rounded-2xl bg-[#F5F0FF] border border-[#E9DDFB] space-y-2">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <Film className="w-5 h-5 text-[#7C3AED]" />
                                    <div>
                                        <h4 className="font-bold text-xs text-[#211533]">Save past broadcast (VOD Recording)</h4>
                                        <p className="text-[11px] text-[#746783]">
                                            Automatically records the 1080p stream on MediaMTX and publishes it to your Videos tab after stream ends.
                                        </p>
                                    </div>
                                </div>
                                <label className="relative inline-flex items-center cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={data.recording_enabled}
                                        onChange={(e) => setData('recording_enabled', e.target.checked)}
                                        className="sr-only peer"
                                    />
                                    <div className="w-11 h-6 bg-[#E9DDFB] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#7C3AED]" />
                                </label>
                            </div>
                            <p className="text-[10px] text-[#7C3AED] font-semibold">
                                Note: MediaMTX records strictly the 1080p path ({channel.slug}_1080) in fMP4 format without heavy re-encoding.
                            </p>
                        </div>

                        {/* Submit Button */}
                        <div className="pt-2 flex justify-end">
                            <button
                                type="submit"
                                disabled={processing}
                                className="flex items-center gap-2 px-6 py-3 bg-gradient-primary text-white text-xs font-bold rounded-xl shadow-lg shadow-[#7C3AED]/25 hover:opacity-95 disabled:opacity-50 transition"
                            >
                                <Save className="w-4 h-4" />
                                <span>Save Broadcast Settings</span>
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </DashboardLayout>
    );
}
