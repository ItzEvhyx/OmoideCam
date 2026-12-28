// Browser-session-scoped local storage (IndexedDB + sessionStorage session token).
// - Persists across page reloads and in-tab navigation.
// - Automatically disappears when the user exits the browser (sessionStorage clears).
// - Safe across multiple open tabs (BroadcastChannel liveness check before GC).
// - Falls back cleanly to sessionStorage if IndexedDB is unavailable.

const DB_NAME = "omoidecam_local_v1";
const DB_VERSION = 1;
const STORE_SESSIONS = "sessions";
const STORE_QR = "qr_strips";

const SESSION_ID_KEY = "omoidecam_session_id";
const FALLBACK_DATA_KEY = "omoidecam_session_data";
const GC_CHANNEL_NAME = "omoidecam_session_gc";

let gcChannel = null;
let gcInitialized = false;
let dbPromise = null;

function isBrowser() {
  return typeof window !== "undefined";
}

function generateSessionId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function openDB() {
  if (!isBrowser() || !("indexedDB" in window)) {
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_SESSIONS)) {
          db.createObjectStore(STORE_SESSIONS, { keyPath: "sessionId" });
        }
        if (!db.objectStoreNames.contains(STORE_QR)) {
          db.createObjectStore(STORE_QR, { keyPath: "roomId" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        dbPromise = null;
        resolve(null);
      };
    } catch {
      dbPromise = null;
      resolve(null);
    }
  });

  return dbPromise;
}

function setupGcListener(mySessionId) {
  if (!isBrowser() || gcInitialized || typeof BroadcastChannel === "undefined") return;
  gcInitialized = true;
  try {
    gcChannel = new BroadcastChannel(GC_CHANNEL_NAME);
    gcChannel.onmessage = (event) => {
      const msg = event.data;
      if (msg?.type === "WHO_IS_ALIVE" && mySessionId) {
        gcChannel.postMessage({ type: "ALIVE", sessionId: mySessionId });
      }
    };
  } catch {
    gcChannel = null;
  }
}

async function cleanupOrphanedSessions(mySessionId) {
  const aliveIds = new Set([mySessionId]);

  if (typeof BroadcastChannel !== "undefined") {
    await new Promise((resolve) => {
      let tempChannel = null;
      try {
        tempChannel = new BroadcastChannel(GC_CHANNEL_NAME);
        tempChannel.onmessage = (event) => {
          if (event.data?.type === "ALIVE" && event.data.sessionId) {
            aliveIds.add(event.data.sessionId);
          }
        };
        tempChannel.postMessage({ type: "WHO_IS_ALIVE" });
        setTimeout(() => {
          try {
            tempChannel.close();
          } catch { /* ignore */ }
          resolve();
        }, 200);
      } catch {
        resolve();
      }
    });
  }

  const db = await openDB();
  if (!db) return;

  try {
    const tx = db.transaction([STORE_SESSIONS, STORE_QR], "readwrite");
    const sessStore = tx.objectStore(STORE_SESSIONS);
    const qrStore = tx.objectStore(STORE_QR);

    const keysReq = sessStore.getAllKeys();
    keysReq.onsuccess = () => {
      for (const key of keysReq.result || []) {
        if (!aliveIds.has(key)) {
          sessStore.delete(key);
        }
      }
    };

    const qrAllReq = qrStore.getAll();
    qrAllReq.onsuccess = () => {
      const now = Date.now();
      for (const rec of qrAllReq.result || []) {
        if (!aliveIds.has(rec.sessionId) || (rec.expiresAt && rec.expiresAt < now)) {
          qrStore.delete(rec.roomId);
        }
      }
    };
  } catch {
    // Non-fatal cleanup error
  }
}

export function getOrCreateSessionId() {
  if (!isBrowser()) return null;

  try {
    let sessionId = sessionStorage.getItem(SESSION_ID_KEY);
    let isNewSession = false;

    if (!sessionId) {
      sessionId = generateSessionId();
      sessionStorage.setItem(SESSION_ID_KEY, sessionId);
      isNewSession = true;
    }

    setupGcListener(sessionId);

    if (isNewSession) {
      // Remove any data left over from previous closed browser sessions
      cleanupOrphanedSessions(sessionId);
    }

    return sessionId;
  } catch {
    return null;
  }
}

async function readSessionRecord() {
  const sessionId = getOrCreateSessionId();
  if (!sessionId) return null;

  const db = await openDB();
  if (db) {
    const rec = await new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_SESSIONS, "readonly");
        const req = tx.objectStore(STORE_SESSIONS).get(sessionId);
        req.onsuccess = () => resolve(req.result ?? null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    if (rec) return rec;
  }

  // Fallback: check sessionStorage (also migrates legacy "omoidecam_photos" if present)
  try {
    const raw = sessionStorage.getItem(FALLBACK_DATA_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
    const legacy = sessionStorage.getItem("omoidecam_photos");
    if (legacy) {
      const photos = JSON.parse(legacy);
      if (Array.isArray(photos) && photos.length > 0) {
        return { sessionId, photos, updatedAt: Date.now() };
      }
    }
  } catch {
    // ignore
  }
  return null;
}

async function writeSessionRecord(patch) {
  const sessionId = getOrCreateSessionId();
  if (!sessionId) return;

  const existing = (await readSessionRecord()) ?? { sessionId };
  const next = {
    ...existing,
    ...patch,
    sessionId,
    updatedAt: Date.now(),
  };

  const db = await openDB();
  let savedToDb = false;

  if (db) {
    savedToDb = await new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_SESSIONS, "readwrite");
        tx.objectStore(STORE_SESSIONS).put(next);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
        tx.onabort = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  }

  if (!savedToDb) {
    try {
      sessionStorage.setItem(FALLBACK_DATA_KEY, JSON.stringify(next));
    } catch {
      // If sessionStorage quota is exceeded as a fallback, save lightweight metadata at least
      try {
        const { photos: _p, cameraDraft: _c, uploadDraft: _u, ...metaOnly } = next;
        sessionStorage.setItem(FALLBACK_DATA_KEY, JSON.stringify(metaOnly));
      } catch { /* ignore */ }
    }
  } else {
    // Clear legacy key if present so sessionStorage stays clean
    try {
      sessionStorage.removeItem("omoidecam_photos");
    } catch { /* ignore */ }
  }
}

// ── Public API ────────────────────────────────────────────────────────────────

/** Save finalized strip photos + layout (clears previous customize selections for new shoot). */
export async function saveStripPhotos(photos, layout) {
  const validPhotos = (photos || []).filter(
    (p) => typeof p === "string" && p.startsWith("data:image/") && p.length > 100
  );
  await writeSessionRecord({
    photos: validPhotos,
    layout: layout ?? null,
    customize: {
      selectedFilter: "none",
      filterAdjustments: null,
      selectedBg: null,
      customBg: null,
      selectedSticker: null,
      placedStickers: [],
      selectedTranslation: "en",
      footerColor: "#8198ed",
    },
  });
}

/** Load finalized strip photos + layout + customize state for the current browser session. */
export async function loadStripSession() {
  const rec = await readSessionRecord();
  if (!rec) {
    return {
      photos: [],
      layout: null,
      customize: {
        selectedFilter: "none",
        filterAdjustments: null,
        selectedBg: null,
        customBg: null,
        selectedSticker: null,
        placedStickers: [],
        selectedTranslation: "en",
        footerColor: "#8198ed",
      },
    };
  }
  const validPhotos = (rec.photos || []).filter(
    (p) => typeof p === "string" && p.startsWith("data:image/") && p.length > 100
  );
  return {
    photos: validPhotos,
    layout: rec.layout ?? null,
    customize: {
      selectedFilter: rec.customize?.selectedFilter ?? "none",
      filterAdjustments: rec.customize?.filterAdjustments ?? null,
      selectedBg: rec.customize?.selectedBg ?? null,
      customBg: rec.customize?.customBg ?? null,
      selectedSticker: rec.customize?.selectedSticker ?? null,
      placedStickers: Array.isArray(rec.customize?.placedStickers)
        ? rec.customize.placedStickers
        : [],
      selectedTranslation: rec.customize?.selectedTranslation ?? "en",
      footerColor: rec.customize?.footerColor ?? "#8198ed",
    },
  };
}

/** Persist customization choices (filter, bg, sticker, translation) so reload restores them. */
export async function saveCustomizeState(customize) {
  await writeSessionRecord({ customize });
}

/** Clears current strip photos & customization state when user chooses to retake. */
export async function clearCurrentStripSession() {
  await writeSessionRecord({
    photos: [],
    layout: null,
    cameraDraft: null,
    uploadDraft: null,
    customize: {
      selectedFilter: "none",
      filterAdjustments: null,
      selectedBg: null,
      customBg: null,
      selectedSticker: null,
      placedStickers: [],
      selectedTranslation: "en",
      footerColor: "#8198ed",
    },
  });
}

/** Save/load in-progress camera shots so reloading /camera doesn't lose them. */
export async function saveCameraDraft(layoutId, photos) {
  await writeSessionRecord({
    cameraDraft: { layoutId, photos: photos || [] },
  });
}

export async function loadCameraDraft(layoutId) {
  const rec = await readSessionRecord();
  if (rec?.cameraDraft?.layoutId === layoutId && Array.isArray(rec.cameraDraft.photos)) {
    return rec.cameraDraft.photos.filter(
      (p) => typeof p === "string" && p.startsWith("data:image/") && p.length > 100
    );
  }
  return [];
}

/** Save/load in-progress uploaded photos so reloading upload screen doesn't lose them. */
export async function saveUploadDraft(layoutId, photos) {
  await writeSessionRecord({
    uploadDraft: { layoutId, photos: photos || [] },
  });
}

export async function loadUploadDraft(layoutId) {
  const rec = await readSessionRecord();
  if (rec?.uploadDraft?.layoutId === layoutId && Array.isArray(rec.uploadDraft.photos)) {
    return rec.uploadDraft.photos;
  }
  return null;
}

/** Cache a rendered strip PNG blob locally for instant same-browser QR download links. */
export async function saveLocalQrStrip(roomId, blob, ttlMs = 10 * 60 * 1000) {
  const sessionId = getOrCreateSessionId();
  const db = await openDB();
  if (!db) return;
  await new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_QR, "readwrite");
      tx.objectStore(STORE_QR).put({
        roomId,
        sessionId,
        blob,
        expiresAt: Date.now() + ttlMs,
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function loadLocalQrStrip(roomId) {
  const db = await openDB();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_QR, "readonly");
      const req = tx.objectStore(STORE_QR).get(roomId);
      req.onsuccess = () => {
        const rec = req.result;
        if (!rec || !rec.blob) {
          resolve(null);
          return;
        }
        if (rec.expiresAt && rec.expiresAt < Date.now()) {
          resolve(null);
          return;
        }
        resolve(rec.blob);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}
