<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\Channel;
use App\Models\StreamKey;
use App\Models\User;
use Illuminate\Auth\Events\Verified;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

class AuthController extends Controller
{
    public function showLogin(): Response
    {
        return Inertia::render('Auth/Login');
    }

    public function login(Request $request): RedirectResponse
    {
        $credentials = $request->validate([
            'email' => 'required|email',
            'password' => 'required|string',
        ]);

        $remember = $request->boolean('remember');

        // Two-factor accounts: check the password without logging in, then ask for the code
        $provider = Auth::getProvider();
        $candidate = $provider->retrieveByCredentials($credentials);
        if ($candidate instanceof User && $candidate->hasTwoFactorEnabled()
            && $provider->validateCredentials($candidate, $credentials)) {
            if ($candidate->is_banned) {
                return back()->withErrors(['email' => 'Your account has been banned due to terms violations.']);
            }

            $request->session()->regenerate();
            $request->session()->put([
                'login.id' => $candidate->id,
                'login.remember' => $remember,
                'login.expires_at' => now()->addMinutes(TwoFactorController::CHALLENGE_MINUTES)->timestamp,
            ]);

            return redirect()->route('two-factor.challenge');
        }

        if (Auth::attempt($credentials, $remember)) {
            $request->session()->regenerate();

            $user = Auth::user();
            if ($user->is_banned) {
                Auth::logout();
                $request->session()->invalidate();
                return back()->withErrors(['email' => 'Your account has been banned due to terms violations.']);
            }

            AuditLog::log('user_login', 'user', $user->id, null, $user->id);

            return redirect()->intended(route('home'))->with('success', 'Welcome back!');
        }

        return back()->withErrors([
            'email' => 'The provided credentials do not match our records.',
        ])->onlyInput('email');
    }

    public function showRegister(): Response
    {
        return Inertia::render('Auth/Register');
    }

    public function register(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:100',
            'username' => 'required|string|min:3|max:30|alpha_dash|unique:users,username',
            'email' => 'required|email|max:255|unique:users,email',
            'password' => ['required', 'confirmed', Password::min(8)],
        ]);

        $user = User::create([
            'name' => $validated['name'],
            'username' => strtolower($validated['username']),
            'email' => strtolower($validated['email']),
            'password' => Hash::make($validated['password']),
            'avatar_url' => 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=200&auto=format&fit=crop&q=80',
            'role' => 'streamer', // by default user can both view and stream
        ]);

        // Automatically create channel and generate stream key
        $channel = Channel::create([
            'user_id' => $user->id,
            'name' => $user->name,
            'slug' => $user->username,
            'title' => $user->name . "'s Channel",
            'avatar_url' => $user->avatar_url,
        ]);

        StreamKey::generateForChannel($channel);

        Auth::login($user);
        $request->session()->regenerate();

        AuditLog::log('user_registered', 'user', $user->id, null, $user->id);

        // Send the verification link. A mail problem must not break signup: the user can resend it.
        try {
            $user->sendEmailVerificationNotification();
        } catch (\Throwable $e) {
            report($e);

            return redirect()->route('verification.notice')
                ->with('error', 'Your account was created, but we could not send the verification email. Please try "Resend".');
        }

        return redirect()->route('verification.notice')
            ->with('success', 'Account created! Check your inbox for the verification link.');
    }

    /**
     * "Please verify your email" page.
     */
    public function verificationNotice(Request $request): Response|RedirectResponse
    {
        if ($request->user()->hasVerifiedEmail()) {
            return redirect()->route('dashboard.overview');
        }

        return Inertia::render('Auth/VerifyEmail', [
            'email' => $request->user()->email,
        ]);
    }

    /**
     * Link from the verification email (signed URL).
     */
    public function verifyEmail(Request $request, int $id, string $hash): RedirectResponse
    {
        $user = User::findOrFail($id);

        // The hash must match the email currently on the account (so an old link stops working after an email change)
        if (! hash_equals(sha1($user->getEmailForVerification()), $hash)) {
            abort(403, 'This verification link is invalid or has expired.');
        }

        if (! $user->hasVerifiedEmail()) {
            $user->markEmailAsVerified();
            event(new Verified($user));
            AuditLog::log('email_verified', 'user', $user->id, null, $user->id);
        }

        // Logged in as this account: go straight to the dashboard
        if (Auth::check() && Auth::id() === $user->id) {
            return redirect()->route('dashboard.overview')->with('success', 'Email verified! You can now go live and chat.');
        }

        // Someone else is logged in on this browser: sign them out so the login page is reachable
        // (the login page sends logged-in users to their own dashboard instead)
        if (Auth::check()) {
            Auth::logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        return redirect()->route('login')->with('success', 'Email verified! Please log in to continue.');
    }

    /**
     * Send the verification link again.
     */
    public function resendVerification(Request $request): RedirectResponse
    {
        $user = $request->user();

        if ($user->hasVerifiedEmail()) {
            return redirect()->route('dashboard.overview');
        }

        try {
            $user->sendEmailVerificationNotification();
        } catch (\Throwable $e) {
            report($e);

            return back()->with('error', 'We could not send the email right now. Please try again in a few minutes.');
        }

        return back()->with('success', 'A new verification link has been sent to ' . $user->email . '.');
    }

    public function logout(Request $request): RedirectResponse
    {
        if ($user = Auth::user()) {
            AuditLog::log('user_logout', 'user', $user->id, null, $user->id);
        }

        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect()->route('home')->with('success', 'Logged out successfully.');
    }

    public function showProfile(): Response
    {
        $user = Auth::user()->load('channel');
        return Inertia::render('Profile/Edit', [
            'profileUser' => $user,
            'recoveryCodesLeft' => $user->hasTwoFactorEnabled() ? count($user->two_factor_recovery_codes ?? []) : null,
            'pushConfigured' => \App\Services\WebPushSender::isConfigured(),
        ]);
    }

    public function updateProfile(Request $request): RedirectResponse
    {
        $user = Auth::user();

        $validated = $request->validate([
            'name' => 'required|string|max:100',
            'bio' => 'nullable|string|max:500',
            'avatar_url' => 'nullable|url|max:255',
            'banner_url' => 'nullable|url|max:255',
            'channel_title' => 'nullable|string|max:150',
            'channel_description' => 'nullable|string|max:1000',
            'twitter' => 'nullable|url|max:255',
            'discord' => 'nullable|url|max:255',
            'youtube' => 'nullable|url|max:255',
        ]);

        $user->update([
            'name' => $validated['name'],
            'bio' => $validated['bio'] ?? null,
            'avatar_url' => $validated['avatar_url'] ?? $user->avatar_url,
            'banner_url' => $validated['banner_url'] ?? $user->banner_url,
        ]);

        if ($user->channel) {
            $user->channel->update([
                'name' => $validated['name'],
                'title' => $validated['channel_title'] ?? $user->channel->title,
                'description' => $validated['channel_description'] ?? $user->channel->description,
                'avatar_url' => $user->avatar_url,
                'banner_url' => $user->banner_url,
                'social_links' => [
                    'twitter' => $validated['twitter'] ?? null,
                    'discord' => $validated['discord'] ?? null,
                    'youtube' => $validated['youtube'] ?? null,
                ],
            ]);
        }

        AuditLog::log('profile_updated', 'user', $user->id, null, $user->id);

        return back()->with('success', 'Profile and channel updated successfully.');
    }

    public function changePassword(Request $request): RedirectResponse
    {
        $user = Auth::user();

        $validated = $request->validate([
            'current_password' => 'required|current_password',
            'password' => ['required', 'confirmed', Password::min(8)],
        ]);

        $user->update([
            'password' => Hash::make($validated['password']),
        ]);

        AuditLog::log('password_changed', 'user', $user->id, null, $user->id);

        return back()->with('success', 'Password updated successfully.');
    }
}
