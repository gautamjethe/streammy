<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\User;
use App\Services\TwoFactorAuth;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Turning two-factor login on/off (profile page) and the code prompt shown after the password at login.
 */
class TwoFactorController extends Controller
{
    /** How long the password step of a login stays valid while waiting for the code. */
    public const CHALLENGE_MINUTES = 5;

    public function __construct(private TwoFactorAuth $twoFactor)
    {
    }

    /** Step 1: create a secret and show the QR code. 2FA is not active until confirm() succeeds. */
    public function enable(Request $request): JsonResponse
    {
        $user = $request->user();
        $request->validate(['password' => 'required|string']);

        if (! Hash::check($request->input('password'), $user->password)) {
            return response()->json(['message' => 'Incorrect password.'], 403);
        }

        if ($user->hasTwoFactorEnabled()) {
            return response()->json(['message' => 'Two-factor authentication is already on.'], 422);
        }

        $secret = $this->twoFactor->generateSecret();
        $user->forceFill([
            'two_factor_secret' => $secret,
            'two_factor_recovery_codes' => null,
            'two_factor_confirmed_at' => null,
        ])->save();

        return response()->json([
            'qr_svg' => $this->twoFactor->qrCodeSvg($user, $secret),
            'secret' => $secret,
        ]);
    }

    /** Step 2: the user typed a code from the app. Turn 2FA on and show the recovery codes once. */
    public function confirm(Request $request): JsonResponse
    {
        $user = $request->user();
        $request->validate(['code' => 'required|string']);

        if ($user->hasTwoFactorEnabled() || ! $user->two_factor_secret) {
            return response()->json(['message' => 'Start the setup again.'], 422);
        }

        if (! $this->twoFactor->verifyCode($user, $user->two_factor_secret, $request->input('code'))) {
            return response()->json(['message' => 'That code is not correct. Check the time on your phone and try again.'], 422);
        }

        $codes = $this->twoFactor->generateRecoveryCodes();
        $user->forceFill([
            'two_factor_confirmed_at' => now(),
            'two_factor_recovery_codes' => $codes['hashed'],
        ])->save();

        AuditLog::log('two_factor_enabled', 'user', $user->id, null, $user->id);

        return response()->json(['recovery_codes' => $codes['plain']]);
    }

    /** New set of recovery codes (the old ones stop working). */
    public function regenerateRecoveryCodes(Request $request): JsonResponse
    {
        $user = $request->user();
        $request->validate(['password' => 'required|string']);

        if (! Hash::check($request->input('password'), $user->password)) {
            return response()->json(['message' => 'Incorrect password.'], 403);
        }
        if (! $user->hasTwoFactorEnabled()) {
            return response()->json(['message' => 'Two-factor authentication is off.'], 422);
        }

        $codes = $this->twoFactor->generateRecoveryCodes();
        $user->forceFill(['two_factor_recovery_codes' => $codes['hashed']])->save();

        AuditLog::log('two_factor_recovery_codes_regenerated', 'user', $user->id, null, $user->id);

        return response()->json(['recovery_codes' => $codes['plain']]);
    }

    /** Turn 2FA off: needs the password AND a current code (or a recovery code). */
    public function disable(Request $request): JsonResponse
    {
        $user = $request->user();
        $request->validate([
            'password' => 'required|string',
            'code' => 'nullable|string',
            'recovery_code' => 'nullable|string',
        ]);

        if (! Hash::check($request->input('password'), $user->password)) {
            return response()->json(['message' => 'Incorrect password.'], 403);
        }

        // Setup started but never confirmed: nothing to protect, just clear it
        if ($user->hasTwoFactorEnabled()
            && ! $this->twoFactor->verifyCodeOrRecoveryCode($user, $request->input('code'), $request->input('recovery_code'))) {
            return response()->json(['message' => 'That code is not correct.'], 422);
        }

        $user->forceFill([
            'two_factor_secret' => null,
            'two_factor_recovery_codes' => null,
            'two_factor_confirmed_at' => null,
        ])->save();

        AuditLog::log('two_factor_disabled', 'user', $user->id, null, $user->id);

        return response()->json(['enabled' => false]);
    }

    /** Login step 2: page asking for the code. */
    public function showChallenge(Request $request): Response|RedirectResponse
    {
        if (! $this->pendingUser($request)) {
            return redirect()->route('login');
        }

        return Inertia::render('Auth/TwoFactorChallenge');
    }

    public function verifyChallenge(Request $request): RedirectResponse
    {
        $user = $this->pendingUser($request);
        if (! $user) {
            return redirect()->route('login')->withErrors(['email' => 'Your login expired. Please sign in again.']);
        }

        $request->validate([
            'code' => 'nullable|string|max:20',
            'recovery_code' => 'nullable|string|max:30',
        ]);

        $usedRecovery = ! $request->filled('code') && $request->filled('recovery_code');

        if (! $this->twoFactor->verifyCodeOrRecoveryCode($user, $request->input('code'), $request->input('recovery_code'))) {
            AuditLog::log('two_factor_failed', 'user', $user->id, null, $user->id);

            return back()->withErrors([
                $usedRecovery ? 'recovery_code' : 'code' => $usedRecovery
                    ? 'That recovery code is not valid or was already used.'
                    : 'That code is not correct.',
            ]);
        }

        $remember = (bool) $request->session()->pull('login.remember', false);
        $request->session()->forget(['login.id', 'login.expires_at']);

        Auth::login($user, $remember);
        $request->session()->regenerate();

        AuditLog::log($usedRecovery ? 'user_login_recovery_code' : 'user_login', 'user', $user->id, ['two_factor' => true], $user->id);

        $redirect = redirect()->intended(route('home'))->with('success', 'Welcome back!');

        if ($usedRecovery) {
            $left = count($user->fresh()->two_factor_recovery_codes ?? []);
            $redirect->with('warning', "You signed in with a recovery code. {$left} recovery codes left. Create new ones in your profile if you are running low.");
        }

        return $redirect;
    }

    /** The user who passed the password step and is waiting for the code (null when none or expired). */
    private function pendingUser(Request $request): ?User
    {
        $id = $request->session()->get('login.id');
        $expiresAt = (int) $request->session()->get('login.expires_at', 0);

        if (! $id || $expiresAt < now()->timestamp) {
            return null;
        }

        $user = User::find($id);

        return $user && $user->hasTwoFactorEnabled() ? $user : null;
    }
}
