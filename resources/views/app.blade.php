<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}" class="h-full bg-white text-[#211533]">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <meta name="0100f12206511bfdf3ee814660e93e1c231c5c98" content="0100f12206511bfdf3ee814660e93e1c231c5c98" />

    <title inertia>{{ config('app.name', 'StreamVerse') }}</title>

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
<body class="h-full font-sans antialiased bg-[#FAF8FF] text-[#211533] selection:bg-[#EDE3FF] selection:text-[#7C3AED]">
    @inertia
</body>
</html>
