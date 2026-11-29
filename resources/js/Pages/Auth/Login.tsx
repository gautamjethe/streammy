import React, { useState } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import Navbar from '@/Components/Navbar';
import Footer from '@/Components/Footer';
import FlashMessage from '@/Components/FlashMessage';
import { Mail, Lock, Eye, EyeOff, ArrowRight, Radio, Sparkles, CheckCircle2 } from 'lucide-react';

export default function Login() {
    const [showPassword, setShowPassword] = useState(false);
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
        <div className="min-h-screen bg-[#FAF8FF] text-[#211533] flex flex-col font-sans selection:bg-[#EDE3FF] selection:text-[#7C3AED]">
            <Head title="Sign In - StreamVerse" />
            <Navbar />
            <FlashMessage />

            <main className="flex-1 w-full max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-12 py-10 flex items-center justify-center">
                <div className="w-full max-w-5xl bg-white rounded-3xl border border-[#E9DDFB] shadow-2xl shadow-purple-500/10 overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[580px]">
                {/* Left: Showcase & Brand Hero Panel (5 cols) */}
                <div className="hidden lg:flex lg:col-span-5 bg-gradient-to-br from-[#6D28D9] via-[#7C3AED] to-[#A855F7] p-10 text-white flex-col justify-between relative overflow-hidden">
                    {/* Background Ambient Glow & Play Watermark */}
                    <svg
                        className="absolute -right-10 -bottom-10 w-64 h-64 fill-white/10 pointer-events-none"
                        viewBox="0 0 24 24"
                    >
                        <path d="M5 3l14 9-14 9V3z" />
                    </svg>

                    {/* Brand Header */}
                    <div className="relative z-10">
                        <Link href="/" className="inline-flex items-center gap-2.5 group">
                            <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center text-white shadow-md">
                                <svg className="w-5 h-5 fill-white ml-0.5" viewBox="0 0 24 24">
                                    <path d="M5 3l14 9-14 9V3z" />
                                </svg>
                            </div>
                            <span className="font-black text-2xl tracking-tight text-white">
                                StreamVerse
                            </span>
                        </Link>
                    </div>

                    {/* Middle: Feature highlights */}
                    <div className="relative z-10 space-y-6">
                        <div className="space-y-2">
                            <h2 className="text-3xl font-black leading-tight text-white tracking-tight">
                                Stream without limits.
                            </h2>
                            <p className="text-xs text-[#EDE3FF] leading-relaxed">
                                High-performance live streaming powered by MediaMTX. Multi-resolution ingest, automatic fMP4 VOD archiving, and real-time community chat.
                            </p>
                        </div>

                        {/* Feature Badges */}
                        <div className="space-y-2.5">
                            <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-white/15 backdrop-blur-md border border-white/20 text-xs text-white">
                                <CheckCircle2 className="w-4 h-4 text-[#86EFAC] shrink-0" />
                                <span>Ultra-low latency HLS playback</span>
                            </div>
                            <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-white/15 backdrop-blur-md border border-white/20 text-xs text-white">
                                <CheckCircle2 className="w-4 h-4 text-[#86EFAC] shrink-0" />
                                <span>Multi-bitrate OBS Studio ingest</span>
                            </div>
                            <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-white/15 backdrop-blur-md border border-white/20 text-xs text-white">
                                <CheckCircle2 className="w-4 h-4 text-[#86EFAC] shrink-0" />
                                <span>Interactive live chat & moderation</span>
                            </div>
                        </div>
                    </div>

                    {/* Bottom copy */}
                    <div className="relative z-10 text-[11px] text-white/70">
                        <p>© 2026 StreamVerse Live Streaming Platform</p>
                    </div>
                </div>

                {/* Right: Modern Form Panel (7 cols) */}
                <div className="lg:col-span-7 p-8 sm:p-12 lg:p-14 flex flex-col justify-center bg-white">
                    <div className="max-w-md w-full mx-auto space-y-6">
                        {/* Heading */}
                        <div>
                            <h2 className="text-2xl sm:text-3xl font-black text-[#211533] tracking-tight">
                                Welcome Back
                            </h2>
                            <p className="text-xs sm:text-sm text-[#746783] mt-1.5">
                                Enter your credentials to access your stream, dashboard, and live chat.
                            </p>
                        </div>

                        {/* Form */}
                        <form onSubmit={submit} className="space-y-4">
                            {/* Email */}
                            <div>
                                <label className="block text-xs font-extrabold text-[#211533] uppercase tracking-wider mb-1.5">
                                    Email Address
                                </label>
                                <div className="relative">
                                    <input
                                        type="email"
                                        value={data.email}
                                        onChange={(e) => setData('email', e.target.value)}
                                        placeholder="you@example.com"
                                        className="w-full pl-10 pr-4 py-2.5 text-xs bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#7C3AED] focus:border-transparent transition"
                                        required
                                    />
                                    <Mail className="w-4 h-4 text-[#9B91A7] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                </div>
                                {errors.email && (
                                    <p className="text-[#EF4444] text-[11px] font-semibold mt-1.5">{errors.email}</p>
                                )}
                            </div>

                            {/* Password */}
                            <div>
                                <div className="flex items-center justify-between mb-1.5">
                                    <label className="block text-xs font-extrabold text-[#211533] uppercase tracking-wider">
                                        Password
                                    </label>
                                    <a href="#" className="text-xs font-bold text-[#7C3AED] hover:underline">
                                        Forgot?
                                    </a>
                                </div>
                                <div className="relative">
                                    <input
                                        type={showPassword ? 'text' : 'password'}
                                        value={data.password}
                                        onChange={(e) => setData('password', e.target.value)}
                                        placeholder="••••••••"
                                        className="w-full pl-10 pr-10 py-2.5 text-xs bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#7C3AED] focus:border-transparent transition"
                                        required
                                    />
                                    <Lock className="w-4 h-4 text-[#9B91A7] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(!showPassword)}
                                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#9B91A7] hover:text-[#211533]"
                                        aria-label="Toggle password visibility"
                                    >
                                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                    </button>
                                </div>
                                {errors.password && (
                                    <p className="text-[#EF4444] text-[11px] font-semibold mt-1.5">{errors.password}</p>
                                )}
                            </div>

                            {/* Remember Me */}
                            <div className="flex items-center">
                                <label className="flex items-center gap-2 cursor-pointer select-none text-xs text-[#746783]">
                                    <input
                                        type="checkbox"
                                        checked={data.remember}
                                        onChange={(e) => setData('remember', e.target.checked)}
                                        className="w-4 h-4 rounded text-[#7C3AED] focus:ring-[#7C3AED] border-[#E9DDFB]"
                                    />
                                    <span>Keep me signed in</span>
                                </label>
                            </div>

                            {/* Submit Button */}
                            <button
                                type="submit"
                                disabled={processing}
                                className="w-full py-3 px-6 rounded-full bg-gradient-to-r from-[#7C3AED] via-[#9333EA] to-[#C026D3] text-white font-bold text-xs uppercase tracking-wider shadow-lg shadow-purple-500/25 hover:opacity-95 transition flex items-center justify-center gap-2 disabled:opacity-50"
                            >
                                <span>{processing ? 'Signing In...' : 'Sign In to StreamVerse'}</span>
                                <ArrowRight className="w-4 h-4" />
                            </button>
                        </form>

                        {/* Switch to Register */}
                        <div className="pt-4 border-t border-[#F5F0FF] text-center text-xs text-[#746783]">
                            Don't have an account?{' '}
                            <Link href="/register" className="font-extrabold text-[#7C3AED] hover:underline">
                                Create one now →
                            </Link>
                        </div>
                    </div>
                </div>
            </div>
            </main>

            <Footer />
        </div>
    );
}
