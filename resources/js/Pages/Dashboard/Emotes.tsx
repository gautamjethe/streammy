import React, { useRef, useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import DashboardLayout from '@/Components/DashboardLayout';
import { confirmDialog } from '@/Components/ConfirmModal';
import { Emote } from '@/types';
import { Smile, Trash2, Upload } from 'lucide-react';

interface Props {
    emotes: Emote[];
    maxEmotes: number;
}

const inputClass =
    'w-full text-xs bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#7C3AED]';
const labelClass = 'block text-[11px] font-bold text-[#746783] uppercase tracking-wider mb-1.5';
const cardClass = 'bg-white rounded-3xl border border-[#E9DDFB] p-6 md:p-8 shadow-sm space-y-5';

export default function Emotes({ emotes, maxEmotes }: Props) {
    const form = useForm<{ code: string; image: File | null }>({ code: '', image: null });
    const [preview, setPreview] = useState<string | null>(null);
    const fileRef = useRef<HTMLInputElement>(null);
    const full = emotes.length >= maxEmotes;

    const pickFile = (file: File | null) => {
        form.setData('image', file);
        if (preview) URL.revokeObjectURL(preview);
        setPreview(file ? URL.createObjectURL(file) : null);
        // Suggest a code from the file name
        if (file && !form.data.code) {
            const guess = file.name.replace(/\.[^.]+$/, '').replace(/[^A-Za-z0-9]/g, '').slice(0, 32);
            if (guess.length >= 2) form.setData((d) => ({ ...d, image: file, code: guess }));
        }
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post('/dashboard/emotes', {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                form.reset();
                if (preview) URL.revokeObjectURL(preview);
                setPreview(null);
                if (fileRef.current) fileRef.current.value = '';
            },
        });
    };

    const remove = async (emote: Emote) => {
        const ok = await confirmDialog({
            title: `Remove ${emote.code}?`,
            message: 'Old chat messages will show the code as plain text.',
            confirmText: 'Remove',
            cancelText: 'Keep',
            variant: 'danger',
        });
        if (ok) router.delete(`/dashboard/emotes/${emote.id}`, { preserveScroll: true });
    };

    return (
        <DashboardLayout title="Chat Emotes">
            <Head title="Chat emotes" />
            <div className="space-y-6 max-w-5xl">
                <section className={cardClass} aria-labelledby="add-emote">
                    <div className="flex items-center gap-2">
                        <Smile className="w-5 h-5 text-[#7C3AED]" />
                        <h2 id="add-emote" className="text-lg font-extrabold text-[#211533]">Add an emote</h2>
                    </div>
                    <p className="text-xs text-[#746783] leading-relaxed">
                        Viewers type the code in your chat (or pick it from the smiley menu) and everyone sees the image. Codes are
                        case-sensitive, so <code className="font-mono">myHype</code> and <code className="font-mono">myhype</code> are different. Use a
                        square PNG, GIF or WebP with a transparent background, 112×112 px works well (max 512×512, 1 MB).
                    </p>

                    <form onSubmit={submit} className="grid sm:grid-cols-[auto_1fr_auto] gap-4 items-end">
                        <div>
                            <span className={labelClass}>Image</span>
                            <label className="flex items-center justify-center w-20 h-20 rounded-2xl border-2 border-dashed border-[#E9DDFB] bg-[#FAF8FF] hover:border-[#7C3AED] cursor-pointer overflow-hidden transition">
                                {preview ? (
                                    <img src={preview} alt="Preview" className="w-14 h-14 object-contain" />
                                ) : (
                                    <Upload className="w-5 h-5 text-[#9B91A7]" />
                                )}
                                <input
                                    ref={fileRef}
                                    type="file"
                                    accept="image/png,image/gif,image/webp"
                                    className="sr-only"
                                    onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
                                    disabled={full}
                                />
                            </label>
                        </div>
                        <div>
                            <label htmlFor="emote-code" className={labelClass}>Code</label>
                            <input
                                id="emote-code"
                                value={form.data.code}
                                onChange={(e) => form.setData('code', e.target.value.replace(/[^A-Za-z0-9]/g, ''))}
                                maxLength={32}
                                placeholder="e.g. myHype"
                                className={`${inputClass} font-mono`}
                                disabled={full}
                            />
                        </div>
                        <button
                            type="submit"
                            disabled={full || form.processing || !form.data.image || form.data.code.length < 2}
                            className="px-5 py-2.5 rounded-xl bg-[#7C3AED] text-white text-xs font-bold hover:bg-[#6D28D9] disabled:opacity-50 transition"
                        >
                            {form.processing ? 'Uploading…' : 'Add emote'}
                        </button>
                    </form>
                    {(form.errors.code || form.errors.image) && (
                        <p className="text-xs font-semibold text-[#EF4444]">{form.errors.code || form.errors.image}</p>
                    )}
                    {full && <p className="text-xs font-semibold text-[#B45309]">You've reached {maxEmotes} emotes. Remove one to add another.</p>}
                </section>

                <section className={cardClass} aria-labelledby="your-emotes">
                    <div className="flex items-baseline justify-between">
                        <h2 id="your-emotes" className="text-lg font-extrabold text-[#211533]">Your emotes</h2>
                        <span className="text-xs text-[#9B91A7] tabular-nums">
                            {emotes.length} / {maxEmotes}
                        </span>
                    </div>
                    {emotes.length === 0 ? (
                        <p className="text-xs text-[#9B91A7] py-4">No emotes yet. Add your first one above.</p>
                    ) : (
                        <ul className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                            {emotes.map((emote) => (
                                <li key={emote.id} className="group relative flex flex-col items-center gap-2 p-4 rounded-2xl border border-[#E9DDFB] bg-[#FAF8FF]">
                                    <img src={emote.url} alt={emote.code} className="w-14 h-14 object-contain" loading="lazy" />
                                    <span className="text-xs font-mono font-bold text-[#211533] truncate max-w-full">{emote.code}</span>
                                    <button
                                        onClick={() => remove(emote)}
                                        className="absolute top-2 right-2 p-1.5 rounded-lg text-[#9B91A7] hover:text-[#EF4444] hover:bg-white opacity-0 group-hover:opacity-100 focus:opacity-100 transition"
                                        aria-label={`Remove ${emote.code}`}
                                    >
                                        <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            </div>
        </DashboardLayout>
    );
}
