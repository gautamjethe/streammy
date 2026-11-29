import React, { useState } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import Navbar from '@/Components/Navbar';
import Footer from '@/Components/Footer';
import FlashMessage from '@/Components/FlashMessage';
import {
    User as UserIcon,
    AtSign,
    Mail,
    Lock,
    Eye,
    EyeOff,
    ArrowRight,
    Radio,
    Sparkles,
    CheckCircle2,
    Video,
    Shield,
} from 'lucide-react';

export default function Register() {
    const [showPassword, setShowPassword] = useState(false);
    const { data, setData, post, processing, errors } = useForm({
        name: '',
        username: '',
        email: '',
        password: '',
        password_confirmation: '',
        terms: true,
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/register');
    };

    return (
        <div className="min-h-screen bg-[#FAF8FF] text-[#211533] flex flex-col font-sans selection:bg-[#EDE3FF] selection:text-[#7C3AED]">
            <Head title="Create Your StreamVerse Channel" />
            <Navbar />
            <FlashMessage />

            <main className="flex-1 w-full max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-12 py-10 flex items-center justify-center">
                <div className="w-full max-w-5xl bg-white rounded-3xl border border-[#E9DDFB] shadow-2xl shadow-purple-500/10 overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[620px]">
                {/* Left: Showcase & Storytelling Panel (5 cols) */}
                <div className="hidden lg:flex lg:col-span-5 bg-gradient-to-br from-[#7C3AED] via-[#9333EA] to-[#C026D3] p-10 text-white flex-col justify-between relative overflow-hidden">
                    {/* Play Watermark Background */}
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

                    {/* Middle: Value Props */}
                    <div className="relative z-10 space-y-6">
                        <div className="space-y-2">
                            <h2 className="text-3xl font-black leading-tight text-white tracking-tight">
                                Go live in minutes.
                            </h2>
                            <p className="text-xs text-[#EDE3FF] leading-relaxed">
                                Create your free broadcaster account. Receive instant stream keys for OBS, automated 1080p fMP4 recording, and real-time chat tools.
                            </p>
                        </div>

                        {/* Value Bullets */}
                        <div className="space-y-3">
                            <div className="flex items-start gap-3 p-3 rounded-2xl bg-white/15 backdrop-blur-md border border-white/20">
                                <Video className="w-5 h-5 text-[#86EFAC] shrink-0 mt-0.5" />
                                <div className="text-xs">
                                    <p className="font-bold text-white">Dedicated Stream Key</p>
                                    <p className="text-white/80 text-[11px] mt-0.5">Push up to 4 simultaneous quality tiers (1080p, 720p, 480p, 360p).</p>
                                </div>
                            </div>

                            <div className="flex items-start gap-3 p-3 rounded-2xl bg-white/15 backdrop-blur-md border border-white/20">
                                <Radio className="w-5 h-5 text-[#FDE047] shrink-0 mt-0.5" />
                                <div className="text-xs">
                                    <p className="font-bold text-white">Instant VOD Archiving</p>
                                    <p className="text-white/80 text-[11px] mt-0.5">MediaMTX records high-bitrate broadcasts automatically to your studio.</p>
                                </div>
                            </div>

                            <div className="flex items-start gap-3 p-3 rounded-2xl bg-white/15 backdrop-blur-md border border-white/20">
                                <Shield className="w-5 h-5 text-[#C4B5FD] shrink-0 mt-0.5" />
                                <div className="text-xs">
                                    <p className="font-bold text-white">Creator Protection</p>
                                    <p className="text-white/80 text-[11px] mt-0.5">Moderator roles, chat slow-mode, and instant user timeouts.</p>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Bottom */}
                    <div className="relative z-10 text-[11px] text-white/70">
                        <p>© 2026 StreamVerse Live Streaming Platform</p>
                    </div>
                </div>

                {/* Right: Registration Form Panel (7 cols) */}
                <div className="lg:col-span-7 p-8 sm:p-12 lg:p-14 flex flex-col justify-center bg-white">
                    <div className="max-w-md w-full mx-auto space-y-6">
                        {/* Heading */}
                        <div>
                            <h2 className="text-2xl sm:text-3xl font-black text-[#211533] tracking-tight">
                                Create an Account
                            </h2>
                            <p className="text-xs sm:text-sm text-[#746783] mt-1.5">
                                Join our community as a viewer or broadcaster. It only takes 30 seconds.
                            </p>
                        </div>

                        {/* Form */}
                        <form onSubmit={submit} className="space-y-3.5">
                            {/* Display Name */}
                            <div>
                                <label className="block text-xs font-extrabold text-[#211533] uppercase tracking-wider mb-1">
                                    Display Name
                                </label>
                                <div className="relative">
                                    <input
                                        type="text"
                                        value={data.name}
                                        onChange={(e) => setData('name', e.target.value)}
                                        placeholder="Alex Vance"
                                        className="w-full pl-10 pr-4 py-2.5 text-xs bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#7C3AED] focus:border-transparent transition"
                                        required
                                    />
                                    <UserIcon className="w-4 h-4 text-[#9B91A7] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                </div>
                                {errors.name && (
                                    <p className="text-[#EF4444] text-[11px] font-semibold mt-1">{errors.name}</p>
                                )}
                            </div>

                            {/* Username (Handle) */}
                            <div>
                                <label className="block text-xs font-extrabold text-[#211533] uppercase tracking-wider mb-1">
                                    Username (Channel Handle)
                                </label>
                                <div className="relative">
                                    <input
                                        type="text"
                                        value={data.username}
                                        onChange={(e) => setData('username', e.target.value.toLowerCase())}
                                        placeholder="shadowgamer"
                                        className="w-full pl-10 pr-4 py-2.5 text-xs bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#7C3AED] focus:border-transparent transition"
                                        required
                                    />
                                    <AtSign className="w-4 h-4 text-[#9B91A7] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                </div>
                                {errors.username && (
                                    <p className="text-[#EF4444] text-[11px] font-semibold mt-1">{errors.username}</p>
                                )}
                            </div>

                            {/* Email */}
                            <div>
                                <label className="block text-xs font-extrabold text-[#211533] uppercase tracking-wider mb-1">
                                    Email Address
                                </label>
                                <div className="relative">
                                    <input
                                        type="email"
                                        value={data.email}
                                        onChange={(e) => setData('email', e.target.value)}
                                        placeholder="alex@streamverse.tv"
                                        className="w-full pl-10 pr-4 py-2.5 text-xs bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#7C3AED] focus:border-transparent transition"
                                        required
                                    />
                                    <Mail className="w-4 h-4 text-[#9B91A7] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                </div>
                                {errors.email && (
                                    <p className="text-[#EF4444] text-[11px] font-semibold mt-1">{errors.email}</p>
                                )}
                            </div>

                            {/* Password Fields in 2 columns */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-extrabold text-[#211533] uppercase tracking-wider mb-1">
                                        Password
                                    </label>
                                    <div className="relative">
                                        <input
                                            type={showPassword ? 'text' : 'password'}
                                            value={data.password}
                                            onChange={(e) => setData('password', e.target.value)}
                                            placeholder="••••••••"
                                            className="w-full pl-10 pr-9 py-2.5 text-xs bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#7C3AED] focus:border-transparent transition"
                                            required
                                        />
                                        <Lock className="w-4 h-4 text-[#9B91A7] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword(!showPassword)}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9B91A7] hover:text-[#211533]"
                                        >
                                            {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                        </button>
                                    </div>
                                    {errors.password && (
                                        <p className="text-[#EF4444] text-[11px] font-semibold mt-1">{errors.password}</p>
                                    )}
                                </div>

                                <div>
                                    <label className="block text-xs font-extrabold text-[#211533] uppercase tracking-wider mb-1">
                                        Confirm
                                    </label>
                                    <div className="relative">
                                        <input
                                            type={showPassword ? 'text' : 'password'}
                                            value={data.password_confirmation}
                                            onChange={(e) => setData('password_confirmation', e.target.value)}
                                            placeholder="••••••••"
                                            className="w-full pl-10 pr-4 py-2.5 text-xs bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#7C3AED] focus:border-transparent transition"
                                            required
                                        />
                                        <Lock className="w-4 h-4 text-[#9B91A7] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                    </div>
                                </div>
                            </div>

                            {/* Terms Checkbox */}
                            <div className="pt-1">
                                <label className="flex items-center gap-2 cursor-pointer select-none text-xs text-[#746783]">
                                    <input
                                        type="checkbox"
                                        checked={data.terms}
                                        onChange={(e) => setData('terms', e.target.checked)}
                                        className="w-4 h-4 rounded text-[#7C3AED] focus:ring-[#7C3AED] border-[#E9DDFB]"
                                    />
                                    <span>I agree to the Community Guidelines & Terms</span>
                                </label>
                            </div>

                            {/* Submit Button */}
                            <button
                                type="submit"
                                disabled={processing}
                                className="w-full py-3 px-6 rounded-full bg-gradient-to-r from-[#7C3AED] via-[#9333EA] to-[#C026D3] text-white font-bold text-xs uppercase tracking-wider shadow-lg shadow-purple-500/25 hover:opacity-95 transition flex items-center justify-center gap-2 disabled:opacity-50 mt-2"
                            >
                                <span>{processing ? 'Creating Channel...' : 'Create StreamVerse Account'}</span>
                                <ArrowRight className="w-4 h-4" />
                            </button>
                        </form>

                        {/* Switch to Login */}
                        <div className="pt-3 border-t border-[#F5F0FF] text-center text-xs text-[#746783]">
                            Already have an account?{' '}
                            <Link href="/login" className="font-extrabold text-[#7C3AED] hover:underline">
                                Sign in →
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
