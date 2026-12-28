// Zero-backend cross-device photo strip sharing over encrypted ephemeral WSS MQTT relays.
// - Zero server storage: brokers only forward non-retained QoS-0 packets in memory.
// - Works reliably across WiFi <-> 4G/5G carrier NATs, iOS Safari, Android Chrome, and LAN HTTP.
// - End-to-end encrypted with pure-JS ChaCha20 + SHA-256 integrity verification (no crypto.subtle
//   requirement, so LAN http://192.168.x.x URLs work identically to HTTPS).
// - Multi-broker redundancy with windowed flow control and automatic missing-chunk recovery.

import { saveLocalQrStrip, loadLocalQrStrip } from "@/lib/session_storage";

const BROKER_URLS = [
  "wss://broker.hivemq.com:8884/mqtt",
  "wss://broker.emqx.io:8084/mqtt",
  "wss://test.mosquitto.org:8081/mqtt",
];

const TOPIC_PREFIX = "omoidecam/v2";
const PROTOCOL_MAGIC = "OMDC2";
const MAX_STRIP_BYTES = 25 * 1024 * 1024; // 25 MB safety ceiling
const CHUNK_SIZE = 44 * 1024; // 44 KB binary chunks
const WINDOW_SIZE = 16; // ~704 KB in-flight per window
const CHUNK_PACE_MS = 8; // Gentle pacing to prevent public broker burst drops

const PKT_META = 0x01;
const PKT_CHUNK = 0x02;

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

// ---------------------------------------------------------------------------
// Random tokens & bytes
// ---------------------------------------------------------------------------

function randomBytes(len) {
  const out = new Uint8Array(len);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(out);
  } else {
    for (let i = 0; i < len; i++) out[i] = Math.floor(Math.random() * 256);
  }
  return out;
}

function randomToken(len) {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789"; // 31 unambiguous URL-safe chars
  const bytes = randomBytes(len);
  let out = "";
  for (let i = 0; i < len; i++) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

// ---------------------------------------------------------------------------
// Pure-JS SHA-256 (FIPS 180-4) — works synchronously on HTTPS and HTTP LAN
// ---------------------------------------------------------------------------

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function sha256Bytes(data) {
  const len = data.length;
  const bitLenHi = Math.floor((len * 8) / 0x100000000);
  const bitLenLo = (len * 8) >>> 0;
  const paddedLen = ((len + 9 + 63) & ~63);
  const buf = new Uint8Array(paddedLen);
  buf.set(data, 0);
  buf[len] = 0x80;
  const dv = new DataView(buf.buffer);
  dv.setUint32(paddedLen - 8, bitLenHi, false);
  dv.setUint32(paddedLen - 4, bitLenLo, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);
  for (let off = 0; off < paddedLen; off += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = dv.getUint32(off + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3);
      const s1 = ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + temp1) >>> 0;
      d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }
    h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
  }

  const out = new Uint8Array(32);
  const odv = new DataView(out.buffer);
  odv.setUint32(0, h0, false); odv.setUint32(4, h1, false);
  odv.setUint32(8, h2, false); odv.setUint32(12, h3, false);
  odv.setUint32(16, h4, false); odv.setUint32(20, h5, false);
  odv.setUint32(24, h6, false); odv.setUint32(28, h7, false);
  return out;
}

function bytesToHex(bytes) {
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, "0");
  }
  return out;
}

// ---------------------------------------------------------------------------
// Pure-JS ChaCha20 (RFC 8439) stream cipher
// ---------------------------------------------------------------------------

function rotl32(v, c) {
  return ((v << c) | (v >>> (32 - c))) >>> 0;
}

function chacha20Xor(key32, nonce12, input) {
  const kdv = new DataView(key32.buffer, key32.byteOffset, 32);
  const ndv = new DataView(nonce12.buffer, nonce12.byteOffset, 12);
  const init = new Uint32Array(16);
  init[0] = 0x61707865; init[1] = 0x3320646e; init[2] = 0x79622d32; init[3] = 0x6b206574;
  for (let i = 0; i < 8; i++) init[4 + i] = kdv.getUint32(i * 4, true);
  init[12] = 1; // initial block counter
  init[13] = ndv.getUint32(0, true);
  init[14] = ndv.getUint32(4, true);
  init[15] = ndv.getUint32(8, true);

  const out = new Uint8Array(input.length);
  const s = new Uint32Array(16);
  const block = new Uint8Array(64);
  const bdv = new DataView(block.buffer);

  for (let offset = 0; offset < input.length; offset += 64) {
    s.set(init);
    for (let r = 0; r < 10; r++) {
      // Column rounds
      s[0] = (s[0] + s[4]) >>> 0; s[12] = rotl32(s[12] ^ s[0], 16);
      s[8] = (s[8] + s[12]) >>> 0; s[4] = rotl32(s[4] ^ s[8], 12);
      s[0] = (s[0] + s[4]) >>> 0; s[12] = rotl32(s[12] ^ s[0], 8);
      s[8] = (s[8] + s[12]) >>> 0; s[4] = rotl32(s[4] ^ s[8], 7);

      s[1] = (s[1] + s[5]) >>> 0; s[13] = rotl32(s[13] ^ s[1], 16);
      s[9] = (s[9] + s[13]) >>> 0; s[5] = rotl32(s[5] ^ s[9], 12);
      s[1] = (s[1] + s[5]) >>> 0; s[13] = rotl32(s[13] ^ s[1], 8);
      s[9] = (s[9] + s[13]) >>> 0; s[5] = rotl32(s[5] ^ s[9], 7);

      s[2] = (s[2] + s[6]) >>> 0; s[14] = rotl32(s[14] ^ s[2], 16);
      s[10] = (s[10] + s[14]) >>> 0; s[6] = rotl32(s[6] ^ s[10], 12);
      s[2] = (s[2] + s[6]) >>> 0; s[14] = rotl32(s[14] ^ s[2], 8);
      s[10] = (s[10] + s[14]) >>> 0; s[6] = rotl32(s[6] ^ s[10], 7);

      s[3] = (s[3] + s[7]) >>> 0; s[15] = rotl32(s[15] ^ s[3], 16);
      s[11] = (s[11] + s[15]) >>> 0; s[7] = rotl32(s[7] ^ s[11], 12);
      s[3] = (s[3] + s[7]) >>> 0; s[15] = rotl32(s[15] ^ s[3], 8);
      s[11] = (s[11] + s[15]) >>> 0; s[7] = rotl32(s[7] ^ s[11], 7);

      // Diagonal rounds
      s[0] = (s[0] + s[5]) >>> 0; s[15] = rotl32(s[15] ^ s[0], 16);
      s[10] = (s[10] + s[15]) >>> 0; s[5] = rotl32(s[5] ^ s[10], 12);
      s[0] = (s[0] + s[5]) >>> 0; s[15] = rotl32(s[15] ^ s[0], 8);
      s[10] = (s[10] + s[15]) >>> 0; s[5] = rotl32(s[5] ^ s[10], 7);

      s[1] = (s[1] + s[6]) >>> 0; s[12] = rotl32(s[12] ^ s[1], 16);
      s[11] = (s[11] + s[12]) >>> 0; s[6] = rotl32(s[6] ^ s[11], 12);
      s[1] = (s[1] + s[6]) >>> 0; s[12] = rotl32(s[12] ^ s[1], 8);
      s[11] = (s[11] + s[12]) >>> 0; s[6] = rotl32(s[6] ^ s[11], 7);

      s[2] = (s[2] + s[7]) >>> 0; s[13] = rotl32(s[13] ^ s[2], 16);
      s[8] = (s[8] + s[13]) >>> 0; s[7] = rotl32(s[7] ^ s[8], 12);
      s[2] = (s[2] + s[7]) >>> 0; s[13] = rotl32(s[13] ^ s[2], 8);
      s[8] = (s[8] + s[13]) >>> 0; s[7] = rotl32(s[7] ^ s[8], 7);

      s[3] = (s[3] + s[4]) >>> 0; s[14] = rotl32(s[14] ^ s[3], 16);
      s[9] = (s[9] + s[14]) >>> 0; s[4] = rotl32(s[4] ^ s[9], 12);
      s[3] = (s[3] + s[4]) >>> 0; s[14] = rotl32(s[14] ^ s[3], 8);
      s[9] = (s[9] + s[14]) >>> 0; s[4] = rotl32(s[4] ^ s[9], 7);
    }

    for (let i = 0; i < 16; i++) {
      bdv.setUint32(i * 4, (s[i] + init[i]) >>> 0, true);
    }
    init[12] = (init[12] + 1) >>> 0;

    const end = Math.min(64, input.length - offset);
    for (let i = 0; i < end; i++) {
      out[offset + i] = input[offset + i] ^ block[i];
    }
  }

  return out;
}

function deriveCipherContext(roomId, key) {
  const keyBytes = sha256Bytes(textEncoder.encode(`omoidecam:key:${roomId}:${key || ""}`));
  const noncePrefix = sha256Bytes(textEncoder.encode(`omoidecam:nonce:${roomId}:${key || ""}`)).subarray(0, 8);
  return { keyBytes, noncePrefix };
}

function makeNonce(noncePrefix, id32) {
  const nonce = new Uint8Array(12);
  nonce.set(noncePrefix, 0);
  nonce[8] = (id32 >>> 24) & 0xff;
  nonce[9] = (id32 >>> 16) & 0xff;
  nonce[10] = (id32 >>> 8) & 0xff;
  nonce[11] = id32 & 0xff;
  return nonce;
}

function encryptControl(ctx, obj) {
  const salt = randomBytes(4);
  const nonce = new Uint8Array(12);
  nonce.set(ctx.noncePrefix, 0);
  nonce.set(salt, 8);
  const plain = textEncoder.encode(JSON.stringify({ m: PROTOCOL_MAGIC, ...obj }));
  const cipher = chacha20Xor(ctx.keyBytes, nonce, plain);
  const out = new Uint8Array(4 + cipher.length);
  out.set(salt, 0);
  out.set(cipher, 4);
  return out;
}

function decryptControl(ctx, payload) {
  if (!payload || payload.length < 6) return null;
  const nonce = new Uint8Array(12);
  nonce.set(ctx.noncePrefix, 0);
  nonce.set(payload.subarray(0, 4), 8);
  try {
    const plain = chacha20Xor(ctx.keyBytes, nonce, payload.subarray(4));
    const parsed = JSON.parse(textDecoder.decode(plain));
    if (parsed && parsed.m === PROTOCOL_MAGIC) return parsed;
  } catch {
    // Wrong key or malformed packet
  }
  return null;
}

// ---------------------------------------------------------------------------
// Minimal MQTT v3.1.1 over WebSocket client (zero dependencies)
// ---------------------------------------------------------------------------

function encodeRemainingLength(len) {
  const out = [];
  do {
    let b = len % 128;
    len = Math.floor(len / 128);
    if (len > 0) b |= 128;
    out.push(b);
  } while (len > 0);
  return out;
}

function buildMqttConnect(clientId) {
  const cid = textEncoder.encode(clientId);
  const varHeader = [0, 4, 77, 81, 84, 84, 4, 2, 0, 60]; // MQTT v3.1.1, cleanSession=1, keepAlive=60s
  const payload = [cid.length >> 8, cid.length & 0xff, ...cid];
  const rem = encodeRemainingLength(varHeader.length + payload.length);
  return new Uint8Array([0x10, ...rem, ...varHeader, ...payload]);
}

function buildMqttSubscribe(packetId, topic) {
  const t = textEncoder.encode(topic);
  const body = [packetId >> 8, packetId & 0xff, t.length >> 8, t.length & 0xff, ...t, 0]; // QoS 0
  return new Uint8Array([0x82, ...encodeRemainingLength(body.length), ...body]);
}

function buildMqttPublish(topic, data) {
  const t = textEncoder.encode(topic);
  const bodyLen = 2 + t.length + data.length;
  const rem = encodeRemainingLength(bodyLen);
  const pkt = new Uint8Array(1 + rem.length + bodyLen);
  let o = 0;
  pkt[o++] = 0x30; // PUBLISH, QoS 0, retain 0
  for (let i = 0; i < rem.length; i++) pkt[o++] = rem[i];
  pkt[o++] = t.length >> 8;
  pkt[o++] = t.length & 0xff;
  pkt.set(t, o);
  o += t.length;
  pkt.set(data, o);
  return pkt;
}

function createMqttBrokerClient(url, { subscribeTopic, autoReconnect = false, onReady, onMessage, onError }) {
  let ws = null;
  let closed = false;
  let ready = false;
  let rxBuf = new Uint8Array(0);
  let pingTimer = null;
  let reconnectTimer = null;
  let reconnectDelay = 1500;
  let nextPid = 1;

  function clearTimers() {
    if (pingTimer) {
      clearInterval(pingTimer);
      pingTimer = null;
    }
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
  }

  function scheduleReconnect() {
    if (closed || !autoReconnect) return;
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      connect();
    }, reconnectDelay);
    reconnectDelay = Math.min(reconnectDelay * 1.5, 8000);
  }

  function connect() {
    if (closed) return;
    ready = false;
    rxBuf = new Uint8Array(0);

    try {
      ws = new WebSocket(url, ["mqtt"]);
      ws.binaryType = "arraybuffer";
    } catch (err) {
      onError?.(err);
      scheduleReconnect();
      return;
    }

    const socket = ws;

    socket.onopen = () => {
      if (closed || ws !== socket) return;
      const cid = "oc_" + randomToken(10);
      try {
        socket.send(buildMqttConnect(cid));
      } catch {
        // handled by close
      }
    };

    socket.onmessage = (ev) => {
      if (closed || ws !== socket) return;
      const incoming = ev.data instanceof ArrayBuffer ? new Uint8Array(ev.data) : null;
      if (!incoming || incoming.length === 0) return;

      if (rxBuf.length === 0) {
        rxBuf = incoming;
      } else {
        const merged = new Uint8Array(rxBuf.length + incoming.length);
        merged.set(rxBuf, 0);
        merged.set(incoming, rxBuf.length);
        rxBuf = merged;
      }

      while (rxBuf.length >= 2) {
        let mult = 1;
        let remLen = 0;
        let pos = 1;
        let complete = false;
        while (pos < rxBuf.length && pos <= 4) {
          const b = rxBuf[pos++];
          remLen += (b & 127) * mult;
          if ((b & 128) === 0) {
            complete = true;
            break;
          }
          mult *= 128;
        }
        if (!complete || rxBuf.length < pos + remLen) break;

        const header = rxBuf[0];
        const body = rxBuf.subarray(pos, pos + remLen);
        rxBuf = rxBuf.subarray(pos + remLen);

        const pktType = header >> 4;
        if (pktType === 2) {
          // CONNACK
          if (body.length >= 2 && body[1] === 0) {
            reconnectDelay = 1500;
            if (pingTimer) clearInterval(pingTimer);
            pingTimer = setInterval(() => {
              if (!closed && ws && ws.readyState === WebSocket.OPEN) {
                try {
                  ws.send(new Uint8Array([0xc0, 0x00])); // PINGREQ
                } catch {
                  // ignore
                }
              }
            }, 25_000);

            if (subscribeTopic) {
              const pid = nextPid++;
              if (nextPid > 65535) nextPid = 1;
              try {
                socket.send(buildMqttSubscribe(pid, subscribeTopic));
              } catch {
                // ignore
              }
            } else {
              ready = true;
              onReady?.();
            }
          } else {
            try {
              socket.close();
            } catch {
              // ignore
            }
          }
        } else if (pktType === 9) {
          // SUBACK
          if (!ready) {
            ready = true;
            onReady?.();
          }
        } else if (pktType === 3) {
          // PUBLISH
          if (body.length >= 2) {
            const tLen = (body[0] << 8) | body[1];
            const qos = (header >> 1) & 3;
            const payloadStart = 2 + tLen + (qos > 0 ? 2 : 0);
            if (payloadStart <= body.length) {
              const topic = textDecoder.decode(body.subarray(2, 2 + tLen));
              onMessage?.(topic, body.subarray(payloadStart));
            }
          }
        }
      }
    };

    socket.onerror = () => {
      if (closed || ws !== socket) return;
      onError?.(new Error("WebSocket relay error"));
    };

    socket.onclose = () => {
      if (ws !== socket) return;
      ready = false;
      clearTimers();
      if (!closed) {
        scheduleReconnect();
      }
    };
  }

  connect();

  return {
    url,
    isReady: () => !closed && ready && ws && ws.readyState === WebSocket.OPEN,
    publish: (topic, data) => {
      if (closed || !ready || !ws || ws.readyState !== WebSocket.OPEN) return false;
      try {
        ws.send(buildMqttPublish(topic, data));
        return true;
      } catch {
        return false;
      }
    },
    close: () => {
      closed = true;
      ready = false;
      clearTimers();
      if (ws) {
        try {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(new Uint8Array([0xe0, 0x00])); // DISCONNECT
          }
          ws.close();
        } catch {
          // ignore
        }
        ws = null;
      }
    },
  };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ---------------------------------------------------------------------------
// Sender: hostStripForQR
// ---------------------------------------------------------------------------

/**
 * Hosts a rendered PNG strip for cross-device QR scanning via encrypted WSS relays.
 * Returns { roomId, key, shareUrl, close }.
 */
export async function hostStripForQR(pngBlob, { onStatus, onProgress, onTransferComplete } = {}) {
  const roomId = randomToken(12);
  const key = randomToken(16);

  // Cache locally in this browser for instant same-device opening
  await saveLocalQrStrip(roomId, pngBlob, 10 * 60 * 1000);

  const arrayBuffer = await pngBlob.arrayBuffer();
  const plaintext = new Uint8Array(arrayBuffer);
  const mime = pngBlob.type || "image/png";
  const totalBytes = plaintext.length;
  const totalChunks = Math.max(1, Math.ceil(totalBytes / CHUNK_SIZE));
  const sha256Hex = bytesToHex(sha256Bytes(plaintext));
  const ctx = deriveCipherContext(roomId, key);

  // Pre-build encrypted META packet once
  const metaJson = textEncoder.encode(
    JSON.stringify({
      m: PROTOCOL_MAGIC,
      totalChunks,
      totalBytes,
      mime,
      sha256: sha256Hex,
    })
  );
  const encMeta = chacha20Xor(ctx.keyBytes, makeNonce(ctx.noncePrefix, 0x7fffffff), metaJson);
  const metaPacket = new Uint8Array(1 + encMeta.length);
  metaPacket[0] = PKT_META;
  metaPacket.set(encMeta, 1);

  // Lazy-encrypted chunk cache so resends or second scans don't re-encrypt
  const encryptedChunks = new Array(totalChunks);
  function getChunkPacket(idx) {
    if (encryptedChunks[idx]) return encryptedChunks[idx];
    const start = idx * CHUNK_SIZE;
    const end = Math.min(totalBytes, start + CHUNK_SIZE);
    const enc = chacha20Xor(ctx.keyBytes, makeNonce(ctx.noncePrefix, idx), plaintext.subarray(start, end));
    const pkt = new Uint8Array(3 + enc.length);
    pkt[0] = PKT_CHUNK;
    pkt[1] = (idx >> 8) & 0xff;
    pkt[2] = idx & 0xff;
    pkt.set(enc, 3);
    encryptedChunks[idx] = pkt;
    return pkt;
  }

  const controlTopic = `${TOPIC_PREFIX}/${roomId}/c`;
  let closed = false;
  let readyCount = 0;
  const failedBrokers = new Set();
  let hasReportedReady = false;

  // Per-receiver transfer state: cid -> { lastHelloAt, acked, sentSet, sending, queue, activeBroker }
  const peers = new Map();

  function getPeer(cid, broker) {
    let p = peers.get(cid);
    if (!p) {
      p = {
        cid,
        activeBroker: broker,
        lastHelloAt: 0,
        acked: false,
        sentSet: new Set(),
        sending: false,
        queue: [],
        sendMeta: false,
      };
      peers.set(cid, p);
    } else {
      p.activeBroker = broker;
    }
    return p;
  }

  async function pumpPeer(peer) {
    if (peer.sending || closed) return;
    peer.sending = true;
    try {
      const dataTopic = `${TOPIC_PREFIX}/${roomId}/d/${peer.cid}`;

      while (!closed && (peer.sendMeta || peer.queue.length > 0)) {
        const broker = peer.activeBroker;
        if (!broker || !broker.isReady()) break;

        if (peer.sendMeta) {
          peer.sendMeta = false;
          broker.publish(dataTopic, metaPacket);
          await sleep(15);
        }

        if (peer.queue.length > 0) {
          const idx = peer.queue.shift();
          if (idx >= 0 && idx < totalChunks) {
            const ok = broker.publish(dataTopic, getChunkPacket(idx));
            if (!ok) {
              peer.queue.unshift(idx);
              break;
            }
            peer.sentSet.add(idx);
            const pct = Math.min(99, Math.round((peer.sentSet.size / totalChunks) * 100));
            onStatus?.("sending");
            onProgress?.(pct);
            if (CHUNK_PACE_MS > 0) {
              await sleep(CHUNK_PACE_MS);
            }
          }
        }
      }
    } finally {
      peer.sending = false;
    }
  }

  function handleControlMessage(broker, payload) {
    if (closed) return;
    const msg = decryptControl(ctx, payload);
    if (!msg || !msg.cid) return;

    const peer = getPeer(msg.cid, broker);

    if (msg.t === "hello") {
      const now = Date.now();
      // Ignore duplicate hello bursts across simultaneous brokers within 1s
      if (now - peer.lastHelloAt < 1000 && peer.activeBroker?.isReady()) {
        return;
      }
      peer.lastHelloAt = now;
      peer.acked = false;
      peer.sendMeta = true;
      peer.queue = [];
      const firstBatch = Math.min(WINDOW_SIZE, totalChunks);
      for (let i = 0; i < firstBatch; i++) peer.queue.push(i);

      onStatus?.("connected");
      pumpPeer(peer);
    } else if (msg.t === "want" && Array.isArray(msg.idx)) {
      const existing = new Set(peer.queue);
      for (const idx of msg.idx) {
        if (Number.isInteger(idx) && idx >= 0 && idx < totalChunks && !existing.has(idx)) {
          peer.queue.push(idx);
          existing.add(idx);
        }
      }
      pumpPeer(peer);
    } else if (msg.t === "ack") {
      if (!peer.acked) {
        peer.acked = true;
        peer.queue = [];
        onProgress?.(100);
        onStatus?.("sent");
        onTransferComplete?.();
      }
    }
  }

  onStatus?.("connecting");

  let resolveFirstReady;
  const firstReadyPromise = new Promise((resolve) => {
    resolveFirstReady = resolve;
  });

  const brokers = BROKER_URLS.map((url) => {
    const client = createMqttBrokerClient(url, {
      subscribeTopic: controlTopic,
      autoReconnect: true,
      onReady: () => {
        readyCount++;
        failedBrokers.delete(url);
        if (!hasReportedReady && !closed) {
          hasReportedReady = true;
          onStatus?.("waiting");
          resolveFirstReady(true);
        }
      },
      onMessage: (_topic, payload) => {
        handleControlMessage(client, payload);
      },
      onError: () => {
        failedBrokers.add(url);
        if (!hasReportedReady && failedBrokers.size >= BROKER_URLS.length && !closed) {
          onStatus?.("relay-error");
          resolveFirstReady(false);
        }
      },
    });
    return client;
  });

  // Wait briefly (up to 2.5s) for the first relay to connect & subscribe so QR is immediately live
  await Promise.race([firstReadyPromise, sleep(2500)]);

  if (!hasReportedReady && !closed && readyCount === 0) {
    // Still connecting in the background; keep status visible
    onStatus?.("connecting");
  }

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const shareUrl = `${origin}/download?r=${roomId}&k=${key}`;

  return {
    roomId,
    key,
    shareUrl,
    close: () => {
      closed = true;
      peers.clear();
      for (const b of brokers) b.close();
    },
  };
}

// ---------------------------------------------------------------------------
// Receiver: receiveStripFromQR
// ---------------------------------------------------------------------------

/**
 * Connects to a QR-hosted strip session and downloads the PNG Blob.
 * Checks local browser storage first (instant on the same browser).
 * Returns a cleanup function.
 */
export function receiveStripFromQR(
  roomId,
  key,
  { onStatus, onProgress, onBlob, onError, timeoutMs = 25_000, skipLocalCache = false } = {}
) {
  let cancelled = false;
  let finished = false;
  let brokers = [];
  let helloTimer = null;
  let stallTimer = null;
  let inactivityTimer = null;

  const cleanup = () => {
    cancelled = true;
    if (helloTimer) {
      clearInterval(helloTimer);
      helloTimer = null;
    }
    if (stallTimer) {
      clearTimeout(stallTimer);
      stallTimer = null;
    }
    if (inactivityTimer) {
      clearTimeout(inactivityTimer);
      inactivityTimer = null;
    }
    for (const b of brokers) b.close();
    brokers = [];
  };

  (async () => {
    try {
      onStatus?.("checking");

      if (!skipLocalCache) {
        const localBlob = await loadLocalQrStrip(roomId);
        if (cancelled) return;
        if (localBlob && localBlob.size > 0) {
          finished = true;
          onProgress?.(100);
          onStatus?.("ready");
          onBlob?.(localBlob);
          return;
        }
      }

      onStatus?.("connecting");

      const cid = randomToken(8);
      const ctx = deriveCipherContext(roomId, key);
      const controlTopic = `${TOPIC_PREFIX}/${roomId}/c`;
      const dataTopic = `${TOPIC_PREFIX}/${roomId}/d/${cid}`;

      let meta = null;
      let chunks = null;
      let receivedCount = 0;
      let preferredBroker = null;
      let inFlight = new Set();
      let stallCount = 0;
      const failedBrokers = new Set();
      let anyReady = false;

      const resetInactivityTimer = () => {
        if (inactivityTimer) clearTimeout(inactivityTimer);
        inactivityTimer = setTimeout(() => {
          if (cancelled || finished) return;
          cleanup();
          onError?.(
            "Could not connect to the original device. Make sure the QR code popup is still open on the other screen, then tap Retry."
          );
        }, timeoutMs);
      };

      const sendHello = (specificBroker = null) => {
        if (cancelled || finished || meta) return;
        const pkt = encryptControl(ctx, { t: "hello", cid });
        if (specificBroker) {
          specificBroker.publish(controlTopic, pkt);
          return;
        }
        for (const b of brokers) {
          if (b.isReady()) {
            b.publish(controlTopic, pkt);
          }
        }
      };

      const getNextMissingIndices = (limit) => {
        const missing = [];
        if (!meta || !chunks) return missing;
        for (let i = 0; i < meta.totalChunks && missing.length < limit; i++) {
          if (!chunks[i]) missing.push(i);
        }
        return missing;
      };

      const requestNextWindow = (broadcast = false) => {
        if (cancelled || finished || !meta) return;
        const missing = getNextMissingIndices(WINDOW_SIZE);
        if (missing.length === 0) return;

        inFlight = new Set(missing);
        const pkt = encryptControl(ctx, { t: "want", cid, idx: missing });

        if (!broadcast && preferredBroker && preferredBroker.isReady()) {
          preferredBroker.publish(controlTopic, pkt);
        } else {
          for (const b of brokers) {
            if (b.isReady()) b.publish(controlTopic, pkt);
          }
        }

        scheduleStallCheck();
      };

      const scheduleStallCheck = () => {
        if (stallTimer) clearTimeout(stallTimer);
        stallTimer = setTimeout(() => {
          if (cancelled || finished || !meta) return;
          stallCount++;
          // If preferred broker stalled twice or dropped, fail over across all connected brokers
          requestNextWindow(stallCount >= 2 || !preferredBroker?.isReady());
        }, 700);
      };

      const finishTransfer = () => {
        if (finished || cancelled) return;
        const full = new Uint8Array(meta.totalBytes);
        let offset = 0;
        for (let i = 0; i < meta.totalChunks; i++) {
          if (!chunks[i] || offset + chunks[i].length > meta.totalBytes) {
            cleanup();
            onError?.("Photo strip transfer was corrupted. Please tap Retry.");
            return;
          }
          full.set(chunks[i], offset);
          offset += chunks[i].length;
        }

        const actualHash = bytesToHex(sha256Bytes(full));
        if (actualHash !== meta.sha256) {
          cleanup();
          onError?.("Photo strip transfer failed integrity verification. Please tap Retry.");
          return;
        }

        finished = true;
        if (helloTimer) clearInterval(helloTimer);
        if (stallTimer) clearTimeout(stallTimer);
        if (inactivityTimer) clearTimeout(inactivityTimer);

        // Acknowledge receipt so sender UI shows "Sent to phone!"
        const ackPkt = encryptControl(ctx, { t: "ack", cid });
        if (preferredBroker?.isReady()) {
          preferredBroker.publish(controlTopic, ackPkt);
        } else {
          for (const b of brokers) {
            if (b.isReady()) b.publish(controlTopic, ackPkt);
          }
        }

        const blob = new Blob([full], { type: meta.mime || "image/png" });
        onProgress?.(100);
        onStatus?.("ready");
        onBlob?.(blob);

        setTimeout(() => {
          for (const b of brokers) b.close();
          brokers = [];
        }, 700);
      };

      const handleDataMessage = (broker, payload) => {
        if (cancelled || finished || !payload || payload.length < 2) return;
        const kind = payload[0];

        if (kind === PKT_META) {
          if (meta) return; // Already received META
          try {
            const plain = chacha20Xor(
              ctx.keyBytes,
              makeNonce(ctx.noncePrefix, 0x7fffffff),
              payload.subarray(1)
            );
            const parsed = JSON.parse(textDecoder.decode(plain));
            if (
              !parsed ||
              parsed.m !== PROTOCOL_MAGIC ||
              !Number.isInteger(parsed.totalChunks) ||
              parsed.totalChunks < 1 ||
              parsed.totalBytes > MAX_STRIP_BYTES
            ) {
              throw new Error("bad-meta");
            }
            meta = parsed;
            chunks = new Array(meta.totalChunks);
            preferredBroker = broker;
            inFlight = new Set();
            for (let i = 0; i < Math.min(WINDOW_SIZE, meta.totalChunks); i++) {
              inFlight.add(i);
            }
            if (helloTimer) {
              clearInterval(helloTimer);
              helloTimer = null;
            }
            resetInactivityTimer();
            onStatus?.("receiving");
            onProgress?.(1);
            scheduleStallCheck();
          } catch {
            cleanup();
            onError?.("Invalid or corrupted QR link. Please scan the QR code again.");
          }
        } else if (kind === PKT_CHUNK && meta && chunks) {
          if (payload.length < 4) return;
          const idx = (payload[1] << 8) | payload[2];
          if (idx < 0 || idx >= meta.totalChunks) return;
          if (chunks[idx]) return; // Duplicate chunk

          const plainChunk = chacha20Xor(
            ctx.keyBytes,
            makeNonce(ctx.noncePrefix, idx),
            payload.subarray(3)
          );
          chunks[idx] = plainChunk;
          receivedCount++;
          stallCount = 0;
          preferredBroker = broker;
          inFlight.delete(idx);
          resetInactivityTimer();

          onStatus?.("receiving");
          onProgress?.(Math.min(99, Math.round((receivedCount / meta.totalChunks) * 100)));

          if (receivedCount === meta.totalChunks) {
            finishTransfer();
          } else if (inFlight.size === 0) {
            requestNextWindow(false);
          } else {
            scheduleStallCheck();
          }
        }
      };

      resetInactivityTimer();

      brokers = BROKER_URLS.map((url) => {
        const client = createMqttBrokerClient(url, {
          subscribeTopic: dataTopic,
          autoReconnect: false,
          onReady: () => {
            if (cancelled || finished) return;
            anyReady = true;
            if (!meta) {
              sendHello(client);
            } else if (!preferredBroker?.isReady()) {
              preferredBroker = client;
              requestNextWindow(false);
            }
          },
          onMessage: (_topic, payload) => {
            handleDataMessage(client, payload);
          },
          onError: () => {
            failedBrokers.add(url);
            if (!anyReady && failedBrokers.size >= BROKER_URLS.length && !cancelled && !finished) {
              cleanup();
              onError?.(
                "Could not reach the transfer relay. Check your internet connection and tap Retry."
              );
            }
          },
        });
        return client;
      });

      // Keep nudging with hello every 1.5s until META arrives
      helloTimer = setInterval(() => {
        if (!meta) sendHello();
      }, 1500);
    } catch (err) {
      if (!cancelled && !finished) {
        cleanup();
        onError?.(err?.message || "Failed to connect for photo strip download.");
      }
    }
  })();

  return cleanup;
}
