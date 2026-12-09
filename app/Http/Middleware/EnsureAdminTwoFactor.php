<?php

namespace App\Http\Middleware;

use App\Models\PlatformSetting;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * When the platform setting "require_admin_two_factor" is on, admins without two-factor login
 * are sent to their profile to set it up before they can use the admin panel.
 */
class EnsureAdminTwoFactor
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user && ! $user->hasTwoFactorEnabled() && PlatformSetting::get('require_admin_two_factor', false)) {
            return redirect()->route('profile.edit')
                ->with('warning', 'Two-factor login is required for admin accounts. Turn it on below to open the admin panel.');
        }

        return $next($request);
    }
}
