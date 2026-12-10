import React, { useState } from 'react';
import { Head, useForm, router } from '@inertiajs/react';
import { Category } from '@/types';
import AdminLayout from '@/Components/AdminLayout';
import { confirmDialog } from '@/Components/ConfirmModal';
import ImageUploader from '@/Components/ImageUploader';
import { Grid, Plus, Trash2, Edit2, Eye } from 'lucide-react';

interface AdminCategoriesProps {
    categories: {
        data: Array<Category & { streams_count: number }>;
        links: any[];
        total: number;
    };
}

export default function AdminCategories({ categories }: AdminCategoriesProps) {
    const [createModalOpen, setCreateModalOpen] = useState(false);

    const createForm = useForm({
        name: '',
        slug: '',
        description: '',
        thumbnail_url: '',
        is_featured: false,
        is_visible: true,
    });

    const handleCreate = (e: React.FormEvent) => {
        e.preventDefault();
        createForm.post('/admin/categories', {
            onSuccess: () => {
                setCreateModalOpen(false);
                createForm.reset();
            },
        });
    };

    const handleDelete = async (id: number) => {
        if (await confirmDialog({
            title: 'Delete this category?',
            message: 'This category will be permanently removed.',
            confirmText: 'Delete Category',
            cancelText: 'Keep It',
            variant: 'danger',
        })) {
            router.delete(`/admin/categories/${id}`);
        }
    };

    return (
        <AdminLayout title="Category Management">
            <Head title="Admin - Categories" />

            <div className="space-y-6">
                <div className="bg-[#12141A] rounded-2xl border border-[#232733] p-6 shadow-sm flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-xl bg-[#2A2140] text-[#A78BFA]">
                            <Grid className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-lg font-bold text-[#ECEEF3]">All Categories ({categories.total})</h2>
                            <p className="text-xs text-[#9AA1B2]">Create, edit and curate streaming categories.</p>
                        </div>
                    </div>

                    <button
                        onClick={() => setCreateModalOpen(true)}
                        className="flex items-center gap-1.5 px-4 py-2.5 bg-gradient-primary text-white text-xs font-bold rounded-xl shadow-md hover:opacity-95 transition"
                    >
                        <Plus className="w-4 h-4" />
                        <span>Add Category</span>
                    </button>
                </div>

                {/* Categories Table */}
                <div className="bg-[#12141A] rounded-2xl border border-[#232733] shadow-sm overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-[#0D0F14] text-[#ECEEF3] uppercase font-bold border-b border-[#232733]">
                                <tr>
                                    <th className="py-3 px-4">Category</th>
                                    <th className="py-3 px-4">Slug</th>
                                    <th className="py-3 px-4">Streams</th>
                                    <th className="py-3 px-4">Featured</th>
                                    <th className="py-3 px-4">Visible</th>
                                    <th className="py-3 px-4 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#1C1F28]">
                                {categories.data.map((c) => (
                                    <tr key={c.id} className="hover:bg-[#0D0F14] transition">
                                        <td className="py-3 px-4">
                                            <div className="flex items-center gap-3">
                                                <img
                                                    src={c.thumbnail_url || 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=80&auto=format&fit=crop&q=80'}
                                                    alt={c.name}
                                                    className="w-10 h-14 rounded-lg object-cover ring-1 ring-[#232733]"
                                                />
                                                <div>
                                                    <h4 className="font-bold text-xs text-[#ECEEF3]">{c.name}</h4>
                                                    <p className="text-[10px] text-[#9AA1B2] max-w-xs truncate">{c.description}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="py-3 px-4 font-mono text-[#9AA1B2]">{c.slug}</td>
                                        <td className="py-3 px-4 font-bold text-[#A78BFA]">{c.streams_count}</td>
                                        <td className="py-3 px-4">
                                            {c.is_featured ? (
                                                <span className="px-2 py-0.5 rounded bg-[#16A34A]/10 text-[#4ADE80] font-bold text-[10px]">
                                                    Yes
                                                </span>
                                            ) : (
                                                <span className="text-[#8A91A3] text-[10px]">No</span>
                                            )}
                                        </td>
                                        <td className="py-3 px-4">
                                            {c.is_visible ? (
                                                <span className="px-2 py-0.5 rounded bg-[#16A34A]/10 text-[#4ADE80] font-bold text-[10px]">
                                                    Active
                                                </span>
                                            ) : (
                                                <span className="px-2 py-0.5 rounded bg-[#4B5162]/10 text-[#9AA1B2] font-bold text-[10px]">
                                                    Hidden
                                                </span>
                                            )}
                                        </td>
                                        <td className="py-3 px-4 text-right">
                                            <button
                                                onClick={() => handleDelete(c.id)}
                                                className="p-1.5 text-[#8A91A3] hover:text-[#F87171] transition"
                                                title="Delete Category"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* Modal: Create Category */}
            {createModalOpen && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-[#12141A] rounded-2xl border border-[#232733] p-6 max-w-md w-full max-h-[90vh] overflow-y-auto shadow-2xl animate-in zoom-in-95 space-y-4">
                        <h3 className="font-bold text-base text-[#ECEEF3]">Add New Category</h3>
                        <form onSubmit={handleCreate} className="space-y-3 text-xs">
                            <div>
                                <label className="block font-bold text-[#ECEEF3] uppercase mb-1">Name</label>
                                <input
                                    type="text"
                                    value={createForm.data.name}
                                    onChange={(e) => createForm.setData('name', e.target.value)}
                                    placeholder="e.g. Counter-Strike 2"
                                    className="w-full px-3 py-2 bg-[#0D0F14] border border-[#232733] rounded-xl"
                                    required
                                />
                            </div>
                            <div>
                                <label className="block font-bold text-[#ECEEF3] uppercase mb-1">Slug (Optional)</label>
                                <input
                                    type="text"
                                    value={createForm.data.slug}
                                    onChange={(e) => createForm.setData('slug', e.target.value)}
                                    placeholder="counter-strike-2"
                                    className="w-full px-3 py-2 bg-[#0D0F14] border border-[#232733] rounded-xl"
                                />
                            </div>
                            <div>
                                <label className="block font-bold text-[#ECEEF3] uppercase mb-1">Description</label>
                                <textarea
                                    value={createForm.data.description}
                                    onChange={(e) => createForm.setData('description', e.target.value)}
                                    rows={2}
                                    className="w-full px-3 py-2 bg-[#0D0F14] border border-[#232733] rounded-xl"
                                />
                            </div>
                            <div>
                                <ImageUploader
                                    label="Category Image"
                                    value={createForm.data.thumbnail_url}
                                    onChange={(url) => createForm.setData('thumbnail_url', url)}
                                    type="thumbnail"
                                    aspectRatio="square"
                                    allowUrl={false}
                                    helperText="Upload a cover image for this category (PNG, JPG, WEBP or GIF, up to 10MB)."
                                />
                                {createForm.errors.thumbnail_url && (
                                    <p className="text-[#F87171] text-[11px] font-semibold mt-1">{createForm.errors.thumbnail_url}</p>
                                )}
                            </div>
                            <div className="flex items-center gap-4 pt-2">
                                <label className="flex items-center gap-2 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={createForm.data.is_featured}
                                        onChange={(e) => createForm.setData('is_featured', e.target.checked)}
                                        className="rounded text-[#A78BFA]"
                                    />
                                    <span>Featured</span>
                                </label>
                                <label className="flex items-center gap-2 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={createForm.data.is_visible}
                                        onChange={(e) => createForm.setData('is_visible', e.target.checked)}
                                        className="rounded text-[#A78BFA]"
                                    />
                                    <span>Visible</span>
                                </label>
                            </div>
                            <div className="flex justify-end gap-2 pt-4">
                                <button
                                    type="button"
                                    onClick={() => setCreateModalOpen(false)}
                                    className="px-4 py-2 font-semibold text-[#9AA1B2]"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={createForm.processing}
                                    className="px-5 py-2 bg-gradient-primary text-white font-bold rounded-xl shadow-md"
                                >
                                    Create Category
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </AdminLayout>
    );
}
