#!/usr/bin/env bash
# MediaMTX "runOnRecordSegmentComplete" hook (runs on the streaming VPS).
#
# Install:
#   sudo install -m 755 mediamtx-recording-complete.sh /usr/local/bin/mediamtx-recording-complete.sh
#   sudo tee /etc/mediamtx/recording.env >/dev/null <<'EOF'
#   LARAVEL_RECORDING_URL=https://your-laravel-app.com/api/mediamtx/recording-complete
#   RECORDING_WEBHOOK_SECRET=the-same-value-as-MEDIAMTX_WEBHOOK_SECRET-in-laravel-.env
#   EOF
#
# Local Laravel testing (Laravel on your Mac, MediaMTX on the VPS): keep a reverse tunnel open
#   ssh -R 8001:127.0.0.1:8001 root@stream.nodez.in
# and use LARAVEL_RECORDING_URL=http://127.0.0.1:8001/api/mediamtx/recording-complete
#
# MediaMTX provides: MTX_PATH (e.g. "kairos_1080") and MTX_SEGMENT_PATH (the finished .mp4 file).

set -u

[ -f /etc/mediamtx/recording.env ] && . /etc/mediamtx/recording.env

LARAVEL_RECORDING_URL="${LARAVEL_RECORDING_URL:-}"
RECORDING_WEBHOOK_SECRET="${RECORDING_WEBHOOK_SECRET:-}"
FILE="${MTX_SEGMENT_PATH:-${1:-}}"
CHANNEL_PATH="${MTX_PATH:-${2:-}}"

log() { logger -t mediamtx-recording "$*"; echo "$(date -Is) $*" >&2; }

if [ -z "$LARAVEL_RECORDING_URL" ]; then
    log "LARAVEL_RECORDING_URL is not set in /etc/mediamtx/recording.env - keeping $FILE"
    exit 0
fi

if [ -z "$FILE" ] || [ ! -f "$FILE" ]; then
    log "recording file not found: '$FILE'"
    exit 0
fi

# 1) OPTIONAL: if ffmpeg happens to be installed, remux the fragmented MP4 so it is fully seekable
#    (cheap, no re-encode). ffmpeg is NOT required - without it the file is used exactly as
#    MediaMTX wrote it.
if command -v ffmpeg >/dev/null 2>&1; then
    TMP="${FILE%.mp4}.tmp.mp4"
    if ffmpeg -nostdin -loglevel error -y -i "$FILE" -c copy -movflags +faststart "$TMP"; then
        mv -f "$TMP" "$FILE"
    else
        rm -f "$TMP"
        log "ffmpeg remux failed, keeping original fragmented file"
    fi
fi

# 2) Duration + size
DURATION=0
if command -v ffprobe >/dev/null 2>&1; then
    DURATION="$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$FILE" 2>/dev/null | cut -d. -f1)"
    DURATION="${DURATION:-0}"
fi
# No ffprobe: use the duration MediaMTX reports for the finished segment (seconds, may be a float)
# Only trust MTX_SEGMENT_DURATION when it is a plain number of seconds (e.g. "125" or "125.4").
# Anything else (e.g. a Go-style "2m5s") is ignored and Laravel estimates the length instead.
if [ "${DURATION:-0}" = "0" ] && printf '%s' "${MTX_SEGMENT_DURATION:-}" | grep -Eq '^[0-9]+(\.[0-9]+)?$'; then
    DURATION="${MTX_SEGMENT_DURATION%%.*}"
fi
SIZE="$(stat -c %s "$FILE" 2>/dev/null || echo 0)"

# 3) Tell Laravel. It answers {"keep":true} (VOD created) or {"keep":false} (recording disabled).
RESPONSE="$(curl -sS --max-time 30 --retry 3 --retry-delay 2 \
    -X POST "$LARAVEL_RECORDING_URL" \
    -H 'Content-Type: application/json' \
    -H 'Accept: application/json' \
    -H "X-Webhook-Secret: ${RECORDING_WEBHOOK_SECRET}" \
    -d "{\"channel\":\"${CHANNEL_PATH}\",\"stream_id\":0,\"file_path\":\"${FILE}\",\"duration_seconds\":${DURATION},\"file_size_bytes\":${SIZE}}" 2>&1)"

log "laravel response for $FILE: $RESPONSE"

if printf '%s' "$RESPONSE" | grep -q '"keep":false'; then
    log "recording disabled for this broadcast - deleting $FILE"
    rm -f "$FILE"
fi
# Any other result (Laravel unreachable, error) keeps the file so nothing is lost.
exit 0
