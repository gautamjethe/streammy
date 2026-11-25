<?php

namespace App\Http\Controllers;

use App\Models\Category;
use App\Models\Stream;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class CategoryController extends Controller
{
    public function index(): Response
    {
        $categories = Category::where('is_visible', true)
            ->orderByDesc('total_viewers')
            ->get();

        return Inertia::render('Categories/Index', [
            'categories' => $categories,
        ]);
    }

    public function show(string $slug): Response
    {
        $category = Category::where('slug', $slug)->firstOrFail();

        $streams = Stream::where('category_id', $category->id)
            ->where('is_live', true)
            ->where('visibility', 'public')
            ->with(['channel.user', 'category'])
            ->orderByDesc('current_viewers')
            ->paginate(12);

        return Inertia::render('Categories/Show', [
            'category' => $category,
            'streams' => $streams,
        ]);
    }
}
