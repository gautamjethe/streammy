<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class CheckRole
{
    /**
     * Handle an incoming request.
     *
     * @param  \Closure(\Illuminate\Http\Request): (\Symfony\Component\HttpFoundation\Response)  $next
     * @param  string  ...$roles
     */
    public function handle(Request $request, Closure $next, ...$roles): Response
    {
        $user = $request->user();

        if (! $user) {
            if ($request->expectsJson()) {
                return response()->json(['message' => 'Unauthenticated.'], 401);
            }
            return redirect()->route('login');
        }

        // Super admins have access everywhere
        if ($user->role === 'super_admin') {
            return $next($request);
        }

        // Check if user role is in the allowed roles list
        if (in_array($user->role, $roles)) {
            return $next($request);
        }

        // If 'admin' is required, allow 'super_admin' and 'admin'
        if (in_array('admin', $roles) && in_array($user->role, ['super_admin', 'admin'])) {
            return $next($request);
        }

        if ($request->expectsJson()) {
            return response()->json(['message' => 'Unauthorized action.'], 403);
        }

        abort(403, 'You do not have permission to access this resource.');
    }
}
