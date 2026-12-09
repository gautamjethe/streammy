<?php

namespace App\Services;

use App\Models\User;
use BaconQrCode\Renderer\Image\SvgImageBackEnd;
use BaconQrCode\Renderer\ImageRenderer;
use BaconQrCode\Renderer\RendererStyle\RendererStyle;
use BaconQrCode\Writer;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;
use PragmaRX\Google2FA\Google2FA;

/**
 * Two-factor login with any authenticator app (Google Authenticator, Authy, 1Password, ...)
 * plus one-time recovery codes. Recovery codes are stored only as SHA-256 hashes.
 */
class TwoFactorAuth
{
    public const RECOVERY_CODE_COUNT = 8;

    public function __construct(private Google2FA $google2fa)
    {
    }

    public function generateSecret(): string
    {
        return $this->google2fa->generateSecretKey(32);
    }

    /** QR code (SVG markup) the authenticator app scans. */
    public function qrCodeSvg(User $user, string $secret): string
    {
        $url = $this->google2fa->getQRCodeUrl(config('app.name', 'StreamVerse'), $user->email, $secret);

        $svg = (new Writer(new ImageRenderer(new RendererStyle(192, 1), new SvgImageBackEnd)))->writeString($url);

        // Drop the XML prolog so the markup can be placed straight into the page
        return trim(preg_replace('/^<\?xml.*?\?>/', '', $svg));
    }

    /**
     * Check a 6-digit code from the app. A code that was already used cannot be used again
     * (stops someone replaying a code they saw over the user's shoulder).
     */
    public function verifyCode(User $user, string $secret, string $code): bool
    {
        $code = preg_replace('/\s+/', '', $code);
        if (! preg_match('/^\d{6}$/', $code)) {
            return false;
        }

        $cacheKey = "two_factor:last_timestep:{$user->id}";
        $lastTimestep = Cache::get($cacheKey);

        $timestep = $this->google2fa->verifyKeyNewer($secret, $code, $lastTimestep, 1);
        if ($timestep === false) {
            return false;
        }

        // verifyKeyNewer returns true (not a timestep) when no previous timestep was given
        $timestep = is_int($timestep) ? $timestep : $this->google2fa->getTimestamp();
        Cache::put($cacheKey, $timestep, now()->addMinutes(5));

        return true;
    }

    /**
     * @return array{plain: array<int, string>, hashed: array<int, string>}
     */
    public function generateRecoveryCodes(): array
    {
        $plain = [];
        for ($i = 0; $i < self::RECOVERY_CODE_COUNT; $i++) {
            $plain[] = Str::lower(Str::random(5).'-'.Str::random(5));
        }

        return ['plain' => $plain, 'hashed' => array_map([$this, 'hashRecoveryCode'], $plain)];
    }

    /** Use a recovery code: true and the code is removed, or false if it is not valid. */
    public function consumeRecoveryCode(User $user, string $code): bool
    {
        $hash = $this->hashRecoveryCode($code);
        $codes = $user->two_factor_recovery_codes ?? [];

        foreach ($codes as $index => $stored) {
            if (hash_equals($stored, $hash)) {
                unset($codes[$index]);
                $user->forceFill(['two_factor_recovery_codes' => array_values($codes)])->save();

                return true;
            }
        }

        return false;
    }

    /** A code from the app, or a recovery code. */
    public function verifyCodeOrRecoveryCode(User $user, ?string $code, ?string $recoveryCode = null): bool
    {
        if (! $user->hasTwoFactorEnabled()) {
            return false;
        }

        if ($code !== null && $code !== '' && $this->verifyCode($user, $user->two_factor_secret, $code)) {
            return true;
        }

        return $recoveryCode !== null && $recoveryCode !== '' && $this->consumeRecoveryCode($user, $recoveryCode);
    }

    private function hashRecoveryCode(string $code): string
    {
        return hash('sha256', Str::lower(trim($code)));
    }
}
