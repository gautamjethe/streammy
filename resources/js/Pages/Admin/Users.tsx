import React, { useState } from 'react';
import { Head, router } from '@inertiajs/react';
import { User } from '@/types';
import AdminLayout from '@/Components/AdminLayout';
import { confirmDialog } from '@/Components/ConfirmModal';
import { Users, Search, Shield, Ban, Check, Edit2, Trash2, AlertTriangle } from 'lucide-react';

interface AdminUsersProps {
    users: {
        data: User[];
        links: any[];
        total: number;
    };
    filters: {
        q?: string;
        role?: string;
        status?: string;
    };
}

export default function AdminUsers({ users, filters }: AdminUsersProps) {
    const [searchQuery, setSearchQuery] = useState(filters.q || '');
    const [roleFilter, setRoleFilter] = useState(filters.role || '');
    const [selectedUser, setSelectedUser] = useState<User | null>(null);
    const [roleInput, setRoleInput] = useState<User['role']>('viewer');
    const [isSuspended, setIsSuspended] = useState(false);
    const [isBanned, setIsBanned] = useState(false);

    const applySearch = () => {
        router.get('/admin/users', { q: searchQuery, role: roleFilter }, { preserveState: true });
    };

    const openEditModal = (u: User) => {
        setSelectedUser(u);
        setRoleInput(u.role);
        setIsSuspended(u.is_suspended);
        setIsBanned(u.is_banned);
    };

    const handleToggleSuspend = async (u: User) => {
        if (await confirmDialog({
            title: `${u.is_suspended ? 'Unsuspend' : 'Suspend'} @${u.username}?`,
            message: u.is_suspended
                ? 'This user will regain access to their account.'
                : 'This user will be signed out and blocked from using their account.',
            confirmText: u.is_suspended ? 'Unsuspend' : 'Suspend',
            variant: u.is_suspended ? 'primary' : 'danger',
        })) {
            router.post(`/admin/users/${u.id}/suspend`, {}, {
                preserveScroll: true,
            });
        }
    };

    const handleDeleteUser = async (u: User) => {
        if (await confirmDialog({
            title: `Permanently delete @${u.username}?`,
            message: 'This will delete their channel, streams, recordings, and comments. This cannot be undone.',
            confirmText: 'Delete User',
            cancelText: 'Cancel',
            variant: 'danger',
        })) {
            router.delete(`/admin/users/${u.id}`, {
                preserveScroll: true,
                onSuccess: () => {
                    if (selectedUser?.id === u.id) setSelectedUser(null);
                },
            });
        }
    };

    const handleSaveUser = (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedUser) return;

        router.put(
            `/admin/users/${selectedUser.id}`,
            {
                role: roleInput,
                is_suspended: isSuspended,
                is_banned: isBanned,
            },
            {
                onSuccess: () => setSelectedUser(null),
            }
        );
    };

    return (
        <AdminLayout title="User Management & RBAC">
            <Head title="Admin - Users" />

            <div className="space-y-6">
                {/* Search & Filter Header */}
                <div className="bg-white rounded-3xl border border-[#E9DDFB] p-6 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-xl bg-[#EDE3FF] text-[#7C3AED]">
                            <Users className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-lg font-extrabold text-[#211533]">All Accounts ({users.total})</h2>
                            <p className="text-xs text-[#746783]">Search, filter roles, suspend or ban user accounts.</p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 w-full sm:w-auto">
                        <input
                            type="text"
                            placeholder="Search name, username, email..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && applySearch()}
                            className="px-3.5 py-2 text-xs bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl focus:ring-2 focus:ring-[#7C3AED]"
                        />
                        <button
                            onClick={applySearch}
                            className="px-4 py-2 bg-gradient-primary text-white text-xs font-bold rounded-xl shadow-md"
                        >
                            Search
                        </button>
                    </div>
                </div>

                {/* Users Table */}
                <div className="bg-white rounded-3xl border border-[#E9DDFB] shadow-sm overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-[#FAF8FF] text-[#211533] uppercase font-bold border-b border-[#E9DDFB]">
                                <tr>
                                    <th className="py-3 px-4">User</th>
                                    <th className="py-3 px-4">Email</th>
                                    <th className="py-3 px-4">Role</th>
                                    <th className="py-3 px-4">Status</th>
                                    <th className="py-3 px-4">Created</th>
                                    <th className="py-3 px-4 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#F5F0FF]">
                                {users.data.map((u) => (
                                    <tr key={u.id} className="hover:bg-[#FAF8FF] transition">
                                        <td className="py-3 px-4">
                                            <div className="flex items-center gap-3">
                                                <img
                                                    src={u.avatar_url || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=60&auto=format&fit=crop&q=80'}
                                                    alt={u.name}
                                                    className="w-8 h-8 rounded-full object-cover"
                                                />
                                                <div>
                                                    <h4 className="font-bold text-xs text-[#211533]">{u.name}</h4>
                                                    <p className="text-[10px] text-[#746783]">@{u.username}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="py-3 px-4 text-[#746783]">{u.email}</td>
                                        <td className="py-3 px-4">
                                            <span className="px-2.5 py-0.5 rounded-full bg-[#EDE3FF] text-[#7C3AED] font-bold text-[10px] uppercase">
                                                {u.role.replace('_', ' ')}
                                            </span>
                                        </td>
                                        <td className="py-3 px-4">
                                            {u.is_banned ? (
                                                <span className="px-2 py-0.5 rounded bg-[#EF4444]/10 text-[#EF4444] font-bold text-[10px]">
                                                    Banned
                                                </span>
                                            ) : u.is_suspended ? (
                                                <span className="px-2 py-0.5 rounded bg-[#F59E0B]/10 text-[#F59E0B] font-bold text-[10px]">
                                                    Suspended
                                                </span>
                                            ) : (
                                                <span className="px-2 py-0.5 rounded bg-[#16A34A]/10 text-[#16A34A] font-bold text-[10px]">
                                                    Active
                                                </span>
                                            )}
                                        </td>
                                        <td className="py-3 px-4 text-[#746783]">
                                            {new Date(u.created_at).toLocaleDateString()}
                                        </td>
                                        <td className="py-3 px-4 text-right">
                                            <div className="flex items-center justify-end gap-1.5">
                                                <button
                                                    onClick={() => handleToggleSuspend(u)}
                                                    className={`px-2.5 py-1 rounded-xl text-xs font-bold transition border ${
                                                        u.is_suspended
                                                            ? 'bg-[#16A34A]/10 text-[#16A34A] border-[#16A34A]/20 hover:bg-[#16A34A]/20'
                                                            : 'bg-[#F59E0B]/10 text-[#F59E0B] border-[#F59E0B]/20 hover:bg-[#F59E0B]/20'
                                                    }`}
                                                    title={u.is_suspended ? 'Unsuspend User Account' : 'Suspend Broadcast & User Permissions'}
                                                >
                                                    {u.is_suspended ? 'Unsuspend' : 'Suspend'}
                                                </button>

                                                <button
                                                    onClick={() => openEditModal(u)}
                                                    className="px-2.5 py-1 bg-[#F5F0FF] border border-[#E9DDFB] hover:bg-[#EDE3FF] text-[#7C3AED] font-bold rounded-xl text-xs transition"
                                                >
                                                    Edit
                                                </button>

                                                <button
                                                    onClick={() => handleDeleteUser(u)}
                                                    className="p-1.5 rounded-xl bg-white border border-[#EF4444]/20 hover:bg-[#EF4444]/10 text-[#EF4444] transition"
                                                    title="Permanently Delete User"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* Modal: Edit User Role & Account Status */}
            {selectedUser && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl border border-[#E9DDFB] p-6 max-w-md w-full shadow-2xl animate-in zoom-in-95 space-y-4">
                        <h3 className="font-extrabold text-base text-[#211533]">
                            Edit Account: @{selectedUser.username}
                        </h3>

                        <form onSubmit={handleSaveUser} className="space-y-4 text-xs">
                            <div>
                                <label className="block font-bold text-[#211533] uppercase mb-1">
                                    Assigned Role
                                </label>
                                <select
                                    value={roleInput}
                                    onChange={(e) => setRoleInput(e.target.value as User['role'])}
                                    className="w-full px-3 py-2 bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl font-bold text-[#7C3AED]"
                                >
                                    <option value="super_admin">Super Admin</option>
                                    <option value="admin">Admin</option>
                                    <option value="moderator">Moderator</option>
                                    <option value="streamer">Streamer</option>
                                    <option value="viewer">Viewer</option>
                                </select>
                            </div>

                            <div className="space-y-2 pt-2">
                                <label className="flex items-center gap-2 cursor-pointer font-semibold text-[#211533]">
                                    <input
                                        type="checkbox"
                                        checked={isSuspended}
                                        onChange={(e) => setIsSuspended(e.target.checked)}
                                        className="rounded border-[#E9DDFB] text-[#F59E0B] focus:ring-[#F59E0B]"
                                    />
                                    <span>Suspend Broadcast & Account Permissions</span>
                                </label>

                                <label className="flex items-center gap-2 cursor-pointer font-semibold text-[#EF4444]">
                                    <input
                                        type="checkbox"
                                        checked={isBanned}
                                        onChange={(e) => setIsBanned(e.target.checked)}
                                        className="rounded border-[#E9DDFB] text-[#EF4444] focus:ring-[#EF4444]"
                                    />
                                    <span>Permanently Ban Account from StreamVerse</span>
                                </label>
                            </div>

                            <div className="flex items-center justify-between pt-4 border-t border-[#F5F0FF]">
                                <button
                                    type="button"
                                    onClick={() => handleDeleteUser(selectedUser)}
                                    className="px-3 py-1.5 rounded-xl border border-[#EF4444]/20 bg-[#EF4444]/10 hover:bg-[#EF4444]/20 text-[#EF4444] font-bold text-xs transition flex items-center gap-1.5"
                                >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>Delete Account</span>
                                </button>

                                <div className="flex gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setSelectedUser(null)}
                                        className="px-4 py-2 font-semibold text-[#746783]"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        className="px-5 py-2 bg-gradient-primary text-white font-bold rounded-xl shadow-md hover:opacity-95"
                                    >
                                        Save Changes
                                    </button>
                                </div>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </AdminLayout>
    );
}
