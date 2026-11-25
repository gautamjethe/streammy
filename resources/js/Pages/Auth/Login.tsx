import React from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import FlashMessage from '@/Components/FlashMessage';
import { Radio, Lock, Mail, ArrowRight } from 'lucide-react';

export default function Login() {
    const { data, setData, post, processing, errors } = useForm({
        email: '',
        password: '',
        remember: false,
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/login');
    };

    return (
        <div className="min-h-screen bg-[#FAF8FF] flex items-center justify-center p-4 font-sans text-[#211533]">
            <Head title="Sign In" />
            <FlashMessage />

            <div className="w-full max-w-4xl bg-white rounded-3xl border border-[#E9DDFB] shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-2">
                {/* Left: Decorative Purple Gradient Panel */}
                <div className="hidden md:flex flex-col justify-between p-10 bg-gradient-hero text-white relative overflow-hidden">
                    <div className="relative z-10 space-y-4">
                        <Link href="/" className="flex items-center gap-2">
                            <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center text-white">
                                <Radio className="w-5 h-5 animate-pulse" />
                            </div>
                            <span className="font-extrabold text-2xl tracking-tight">StreamPulse</span>
                        </Link>

                        <div className="pt-8 space-y-2">
                            <h2 className="text-3xl font-extrabold leading-tight">
                                Stream without limits.
                            </h2>
                            <p className="text-sm text-[#EDE3FF] leading-relaxed">
                                High-performance live streaming powered by MediaMTX. Multi-resolution ingest, automatic VOD generation, and real-time community chat.
                            </p>
                        </div>
                    </div>

                    <div className="relative z-10 p-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 text-xs text-[#EDE3FF] space-y-1">
                        <p className="font-bold text-white">Demo Administrator Account:</p>
                        <p>Email: <span className="underline font-mono">admin@streampulse.tv</span></p>
                        <p>Password: <span className="underline font-mono">password123</span></p>
                    </div>
                </div>

                {/* Right: Login Form */}
                <div className="p-8 sm:p-12 flex flex-col justify-center">
                    <div className="mb-6">
                        <h2 className="text-2xl font-extrabold text-[#211533]">Welcome back</h2>
                        <p className="text-xs text-[#746783] mt-1">
                            Sign in to your account to stream or join the chat.
                        </p>
                    </div>

                    <form onSubmit={submit} className="space-y-4">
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
                                    placeholder="yourname@example.com"
                                    className="w-full pl-10 pr-4 py-2.5 text-xs bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#7C3AED] transition"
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
                            <div className="flex items-center justify-between mb-1">
                                <label className="block text-xs font-bold text-[#211533] uppercase">
                                    Password
                                </label>
                            </div>
                            <div className="relative">
                                <input
                                    type="password"
                                    value={data.password}
                                    onChange={(e) => setData('password', e.target.value)}
                                    placeholder="••••••••"
                                    className="w-full pl-10 pr-4 py-2.5 text-xs bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#7C3AED] transition"
                                    required
                                />
                                <Lock className="w-4 h-4 text-[#9B91A7] absolute left-3.5 top-1/2 -translate-y-1/2" />
                            </div>
                            {errors.password && (
                                <p className="text-[#EF4444] text-[11px] font-semibold mt-1">{errors.password}</p>
                            )}
                        </div>

                        {/* Remember Me */}
                        <div className="flex items-center justify-between text-xs">
                            <label className="flex items-center gap-2 text-[#746783] cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={data.remember}
                                    onChange={(e) => setData('remember', e.target.checked)}
                                    className="rounded border-[#E9DDFB] text-[#7C3AED] focus:ring-[#7C3AED]"
                                />
                                <span>Remember me</span>
                            </label>
                        </div>

                        {/* Submit Button */}
                        <button
                            type="submit"
                            disabled={processing}
                            className="w-full py-3 bg-gradient-primary text-white text-xs font-bold rounded-xl shadow-lg shadow-[#7C3AED]/25 hover:opacity-95 disabled:opacity-50 transition flex items-center justify-center gap-2"
                        >
                            <span>Sign In</span>
                            <ArrowRight className="w-4 h-4" />
                        </button>
                    </form>

                    <div className="mt-6 text-center text-xs text-[#746783]">
                        Don't have an account?{' '}
                        <Link href="/register" className="font-bold text-[#7C3AED] hover:underline">
                            Create one for free
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    );
}
