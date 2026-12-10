<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}" class="h-full bg-[#0A0B0F] text-[#ECEEF3]" style="color-scheme: dark">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <meta name="0100f12206511bfdf3ee814660e93e1c231c5c98" content="0100f12206511bfdf3ee814660e93e1c231c5c98" />

    <title inertia>{{ config('app.name', 'StreamVerse') }}</title>

    {{-- Link previews (Discord, X, Slack, WhatsApp...). Crawlers don't run JavaScript, so these are
         rendered on the server from the page's optional "meta" prop. --}}
    @php
        $appName = config('app.name', 'StreamVerse');
        $meta = $page['props']['meta'] ?? [];
        $metaTitle = $meta['title'] ?? $appName;
        $metaDescription = \Illuminate\Support\Str::limit($meta['description'] ?? 'Watch live streams, chat with communities and start broadcasting on '.$appName.'.', 200);
        $metaImage = $meta['image'] ?? null;
        if ($metaImage && ! preg_match('#^https?://#i', $metaImage)) {
            $metaImage = url($metaImage);
        }
        $metaUrl = $meta['url'] ?? url()->current();
    @endphp
    <meta name="description" content="{{ $metaDescription }}">
    <link rel="canonical" href="{{ $metaUrl }}">
    @if (! empty($meta['noindex']))
    <meta name="robots" content="noindex">
    @endif
    <meta property="og:site_name" content="{{ $appName }}">
    <meta property="og:type" content="{{ $meta['type'] ?? 'website' }}">
    <meta property="og:title" content="{{ $metaTitle }}">
    <meta property="og:description" content="{{ $metaDescription }}">
    <meta property="og:url" content="{{ $metaUrl }}">
    @if ($metaImage)
    <meta property="og:image" content="{{ $metaImage }}">
    <meta property="og:image:alt" content="{{ $metaTitle }}">
    @endif
    <meta name="twitter:card" content="{{ $metaImage ? 'summary_large_image' : 'summary' }}">
    <meta name="twitter:title" content="{{ $metaTitle }}">
    <meta name="twitter:description" content="{{ $metaDescription }}">
    @if ($metaImage)
    <meta name="twitter:image" content="{{ $metaImage }}">
    @endif

    <!-- Browser UI colour (address bar / tab strip on supporting browsers) -->
    <meta name="theme-color" content="#7C3AED">
    <meta name="msapplication-TileColor" content="#7C3AED">

    <!-- StreamVerse logo as the browser tab icon -->
    <link rel="icon" href="/favicon.svg" type="image/svg+xml">
    <link rel="shortcut icon" href="/favicon.svg" type="image/svg+xml">

    <!-- Google Fonts: Inter -->
    <link rel="preconnect" href="https://fonts.bunny.net">
    <link href="https://fonts.bunny.net/css?family=inter:300,400,500,600,700,800&display=swap" rel="stylesheet" />

    @viteReactRefresh
    @vite(['resources/css/app.css', 'resources/js/app.tsx'])
    @inertiaHead
</head>
<body class="h-full font-sans antialiased bg-[#0A0B0F] text-[#ECEEF3] selection:bg-[#7C3AED] selection:text-white">
    @inertia
</body>
</html>
