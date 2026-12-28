// Zero-backend P2P photo strip sharing over WebRTC (powered by Trystero).
// - Sender keeps the QR modal open and streams the finished PNG Blob directly to any phone that scans.
// - Receiver opens /download?r=<roomId>&k=<key>, checks local browser cache first,
//   and otherwise receives the PNG directly over an end-to-end encrypted WebRTC DataChannel.

import { joinRoom } from "trystero";
import { saveLocalQrStrip, loadLocalQrStrip } from "@/lib/session_storage";

const APP_ID = "omoidecam-strip-p2p-v1";
const MAX_STRIP_BYTES = 25 * 1024 * 1024; // 25 MB safety ceiling

const RTC_CONFIG = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
    { urls: "stun:stun2.l.google.com:19302" },
    { urls: "stun:stun.cloudflare.com:3478" },
  ],
};

function randomToken(len) {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789"; // unambiguous URL-safe chars
  const bytes = new Uint8Array(len);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < len; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  let out = "";
  for (let i = 0; i < len; i++) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

/**
 * Starts hosting a rendered PNG strip for QR scanning.
 * Returns { roomId, key, shareUrl, close }.
 */
export async function hostStripForQR(pngBlob, { onStatus, onProgress, onTransferComplete } = {}) {
  const roomId = randomToken(10);
  const key = randomToken(6);

  // Cache locally in this browser for instant same-device opening
  await saveLocalQrStrip(roomId, pngBlob, 10 * 60 * 1000);

  const arrayBuffer = await pngBlob.arrayBuffer();
  const payload = new Uint8Array(arrayBuffer);

  const room = joinRoom(
    {
      appId: APP_ID,
      password: key,
      identity: "none",
      maxReceiveBytes: MAX_STRIP_BYTES,
      rtcConfig: RTC_CONFIG,
    },
    roomId
  );

  const stripAction = room.makeAction("strip-png");
  const reqAction = room.makeAction("strip-req");
  const ackAction = room.makeAction("strip-ack");

  const sentToPeers = new Set();

  async function sendToPeer(peerId) {
    if (sentToPeers.has(peerId)) return;
    sentToPeers.add(peerId);
    onStatus?.("sending");
    try {
      await stripAction.send(payload, {
        target: peerId,
        metadata: {
          name: "omoidecam_strip.png",
          mime: "image/png",
          size: payload.byteLength,
        },
        onProgress: (pct) => onProgress?.(Math.round(pct * 100)),
      });
    } catch {
      sentToPeers.delete(peerId);
    }
  }

  room.onPeerJoin(({ peerId }) => {
    onStatus?.("connected");
    sendToPeer(peerId);
  });

  reqAction.onMessage((_msg, { peerId }) => {
    sentToPeers.delete(peerId);
    sendToPeer(peerId);
  });

  ackAction.onMessage(() => {
    onStatus?.("sent");
    onTransferComplete?.();
  });

  room.onError((err) => {
    if (err?.code === "relay-failed") {
      onStatus?.("relay-error");
    }
  });

  onStatus?.("waiting");

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const shareUrl = `${origin}/download?r=${roomId}&k=${key}`;

  return {
    roomId,
    key,
    shareUrl,
    close: () => {
      try {
        room.leave();
      } catch {
        // ignore cleanup errors
      }
    },
  };
}

/**
 * Connects to a QR-hosted strip room and downloads the PNG Blob.
 * Checks local browser storage first (instant if opened on the same browser).
 * Returns a cleanup function.
 */
export function receiveStripFromQR(
  roomId,
  key,
  { onStatus, onProgress, onBlob, onError, timeoutMs = 35_000 } = {}
) {
  let cancelled = false;
  let room = null;
  let timeoutId = null;
  let received = false;

  const cleanup = () => {
    cancelled = true;
    if (timeoutId) clearTimeout(timeoutId);
    if (room) {
      try {
        room.leave();
      } catch {
        // ignore
      }
      room = null;
    }
  };

  (async () => {
    try {
      onStatus?.("checking");

      // Fast-path: same browser / device
      const localBlob = await loadLocalQrStrip(roomId);
      if (cancelled) return;
      if (localBlob && localBlob.size > 0) {
        received = true;
        onProgress?.(100);
        onStatus?.("ready");
        onBlob?.(localBlob);
        return;
      }

      onStatus?.("connecting");

      room = joinRoom(
        {
          appId: APP_ID,
          password: key || undefined,
          identity: "none",
          maxReceiveBytes: MAX_STRIP_BYTES,
          rtcConfig: RTC_CONFIG,
        },
        roomId
      );

      const stripAction = room.makeAction("strip-png");
      const reqAction = room.makeAction("strip-req");
      const ackAction = room.makeAction("strip-ack");

      stripAction.onReceive(({ byteLength }) => byteLength <= MAX_STRIP_BYTES);

      stripAction.onReceiveProgress((pct) => {
        if (cancelled) return;
        onStatus?.("receiving");
        onProgress?.(Math.round(pct * 100));
      });

      stripAction.onMessage((data, { peerId }) => {
        if (cancelled || received) return;
        received = true;
        if (timeoutId) clearTimeout(timeoutId);

        const blob =
          data instanceof Blob
            ? data
            : new Blob([data], { type: "image/png" });

        // Acknowledge receipt so sender UI updates
        ackAction.send({ ok: true }, { target: peerId }).catch(() => {});

        onProgress?.(100);
        onStatus?.("ready");
        onBlob?.(blob);

        // Leave room shortly after ACK flushes
        setTimeout(() => {
          try {
            room?.leave();
          } catch {
            // ignore
          }
        }, 1000);
      });

      room.onPeerJoin(({ peerId }) => {
        if (cancelled || received) return;
        onStatus?.("receiving");
        reqAction.send({ want: true }, { target: peerId }).catch(() => {});
      });

      room.onError((err) => {
        if (cancelled || received) return;
        if (err?.code === "relay-failed") {
          cleanup();
          onError?.("Could not reach the P2P relay network. Check your internet connection and tap Retry.");
        } else if (err?.code === "decrypt-failed") {
          cleanup();
          onError?.("Invalid or corrupted QR link. Please scan the QR code again.");
        }
      });

      timeoutId = setTimeout(() => {
        if (cancelled || received) return;
        cleanup();
        onError?.(
          "Could not connect to the original device. Make sure the QR code popup is still open on the other screen, then tap Retry."
        );
      }, timeoutMs);
    } catch (err) {
      if (!cancelled && !received) {
        cleanup();
        onError?.(err?.message || "Failed to connect for photo strip download.");
      }
    }
  })();

  return cleanup;
}
