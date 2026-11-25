import React from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import FlashMessage from '@/Components/FlashMessage';
import { Radio, Lock, Mail, User as UserIcon, AtSign, ArrowRight } from 'lucide-react';

export default function Register() {
    const { data, setData, post, processing, errors } = useForm({
        name: '',
        username: '',
        email: '',
        password: '',
        password_confirmation: '',
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/register');
    };

    return (
        <div className="min-h-screen bg-[#FAF8FF] flex items-center justify-center p-4 font-sans text-[#211533]">
            <Head title="Create Your StreamPulse Account" />
            <FlashMessage />

            <div className="w-full max-w-4xl bg-white rounded-3xl border border-[#E9DDFB] shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-2">
                {/* Left: Decorative Gradient Banner */}
                <div className="hidden md:flex flex-col justify-between p-10 bg-gradient-vibrant text-white relative overflow-hidden">
                    <div className="relative z-10 space-y-4">
                        <Link href="/" className="flex items-center gap-2">
                            <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center text-white">
                                <Radio className="w-5 h-5 animate-pulse" />
                            </div>
                            <span className="font-extrabold text-2xl tracking-tight">StreamPulse</span>
                        </Link>

                        <div className="pt-8 space-y-2">
                            <h2 className="text-3xl font-extrabold leading-tight">
                                Broadcast your passion to the world.
                            </h2>
                            <p className="text-sm text-[#EDE3FF] leading-relaxed">
                                Join thousands of creators streaming games, music, coding, and live events. Get instant OBS publishing access with 4 independent stream quality tiers.
                            </p>
                        </div>
                    </div>

                    <div className="relative z-10 text-xs text-[#EDE3FF]">
                        <p>© 2026 StreamPulse Live Streaming Platform</p>
                    </div>
                </div>

                {/* Right: Registration Form */}
                <div className="p-8 sm:p-12 flex flex-col justify-center">
                    <div className="mb-6">
                        <h2 className="text-2xl font-extrabold text-[#211533]">Create an account</h2>
                        <p className="text-xs text-[#746783] mt-1">
                            Get your free live stream channel and stream key immediately.
                        </p>
                    </div>

                    <form onSubmit={submit} className="space-y-3.5">
                        {/* Full Name */}
                        <div>
                            <label className="block text-xs font-bold text-[#211533] uppercase mb-1">
                                Display Name
                            </label>
                            <div className="relative">
                                <input
                                    type="text"
                                    value={data.name}
                                    onChange={(e) => setData('name', e.target.value)}
                                    placeholder="Your Name"
                                    className="w-full pl-10 pr-4 py-2.5 text-xs bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#7C3AED]"
                                    required
                                />
                                <UserIcon className="w-4 h-4 text-[#9B91A7] absolute left-3.5 top-1/2 -translate-y-1/2" />
                            </div>
                            {errors.name && (
                                <p className="text-[#EF4444] text-[11px] font-semibold mt-1">{errors.name}</p>
                            )}
                        </div>

                        {/* Username */}
                        <div>
                            <label className="block text-xs font-bold text-[#211533] uppercase mb-1">
                                Username (Channel URL)
                            </label>
                            <div className="relative">
                                <input
                                    type="text"
                                    value={data.username}
                                    onChange={(e) => setData('username', e.target.value.toLowerCase())}
                                    placeholder="channel_handle"
                                    className="w-full pl-10 pr-4 py-2.5 text-xs bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#7C3AED]"
                                    required
                                />
                                <AtSign className="w-4 h-4 text-[#9B91A7] absolute left-3.5 top-1/2 -translate-y-1/2" />
                            </div>
                            {errors.username && (
                                <p className="text-[#EF4444] text-[11px] font-semibold mt-1">{errors.username}</p>
                            )}
                        </div>

                        {/* Email */}
                        <div>
                            <label className="block text-xs font-bold text-[#211533] uppercase mb-1">
                                Email Address
                            </label>
                            <div className="relative">
                                <input
                                    type="email"
                                    value={data.email}
                                    onChange={(e) => setData('email', e.target.value)}
                                    placeholder="you@domain.com"
                                    className="w-full pl-10 pr-4 py-2.5 text-xs bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#7C3AED]"
                                    required
                                />
                                <Mail className="w-4 h-4 text-[#9B91A7] absolute left-3.5 top-1/2 -translate-y-1/2" />
                            </div>
                            {errors.email && (
                                <p className="text-[#EF4444] text-[11px] font-semibold mt-1">{errors.email}</p>
                            )}
                        </div>

                        {/* Password */}
                        <div>
                            <label className="block text-xs font-bold text-[#211533] uppercase mb-1">
                                Password (min. 8 chars)
                            </label>
                            <div className="relative">
                                <input
                                    type="password"
                                    value={data.password}
                                    onChange={(e) => setData('password', e.target.value)}
                                    placeholder="••••••••"
                                    className="w-full pl-10 pr-4 py-2.5 text-xs bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#7C3AED]"
                                    required
                                />
                                <Lock className="w-4 h-4 text-[#9B91A7] absolute left-3.5 top-1/2 -translate-y-1/2" />
                            </div>
                            {errors.password && (
                                <p className="text-[#EF4444] text-[11px] font-semibold mt-1">{errors.password}</p>
                            )}
                        </div>

                        {/* Password Confirmation */}
                        <div>
                            <label className="block text-xs font-bold text-[#211533] uppercase mb-1">
                                Confirm Password
                            </label>
                            <div className="relative">
                                <input
                                    type="password"
                                    value={data.password_confirmation}
                                    onChange={(e) => setData('password_confirmation', e.target.value)}
                                    placeholder="••••••••"
                                    className="w-full pl-10 pr-4 py-2.5 text-xs bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#7C3AED]"
                                    required
                                />
                                <Lock className="w-4 h-4 text-[#9B91A7] absolute left-3.5 top-1/2 -translate-y-1/2" />
                            </div>
                        </div>

                        {/* Submit Button */}
                        <button
                            type="submit"
                            disabled={processing}
                            className="w-full py-3 bg-gradient-primary text-white text-xs font-bold rounded-xl shadow-lg shadow-[#7C3AED]/25 hover:opacity-95 disabled:opacity-50 transition flex items-center justify-center gap-2 mt-4"
                        >
                            <span>Create Account</span>
                            <ArrowRight className="w-4 h-4" />
                        </button>
                    </form>

                    <div className="mt-6 text-center text-xs text-[#746783]">
                        Already have an account?{' '}
                        <Link href="/login" className="font-bold text-[#7C3AED] hover:underline">
                            Sign in here
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    );
}
