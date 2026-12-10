import { Link } from '@inertiajs/react';

const LINKS = [
    { label: 'Browse', href: '/browse' },
    { label: 'Categories', href: '/categories' },
    { label: 'Creator Studio', href: '/dashboard' },
    { label: 'OBS setup', href: '/dashboard/settings' },
];

export default function Footer() {
    return (
        <footer className="border-t border-[#1C1F28] bg-[#0A0B0F] text-[13px]">
            <div className="max-w-[1600px] mx-auto px-4 sm:px-8 py-6 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-8">
                <Link href="/" className="flex items-center gap-2.5 text-[#ECEEF3] hover:text-[#ECEEF3] font-extrabold text-[15px] tracking-[-0.02em]">
                    <span className="w-6 h-6 rounded-md bg-[#7C3AED] flex items-center justify-center">
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M7 4v16l13-8z" /></svg>
                    </span>
                    StreamVerse
                </Link>
                <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2">
                    {LINKS.map((l) => (
                        <Link key={l.href} href={l.href} className="text-[#9AA1B2] hover:text-[#ECEEF3] font-medium transition-colors">
                            {l.label}
                        </Link>
                    ))}
                </nav>
                <p className="sm:ml-auto text-[#8A91A3]">© {new Date().getFullYear()} StreamVerse</p>
            </div>
        </footer>
    );
}
