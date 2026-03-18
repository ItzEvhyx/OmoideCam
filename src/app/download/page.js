"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";

// ── Canvas compositor ─────────────────────────────────────────────────────────
// photos here are blob: URLs — already fetched through the proxy, no CORS issue
async function compositeStrip({ photos, cols, footerText, selectedSticker, bgSrc }) {
  const SCALE    = 4;
  const STRIP_PX = 185 * SCALE;
  const PAD      = 7   * SCALE;
  const GAP      = 4   * SCALE;
  const FOOTER_H = 26  * SCALE;

  const rows  = Math.ceil(photos.length / cols);
  const slotW = (STRIP_PX - PAD * 2 - GAP * (cols - 1)) / cols;
  const slotH = slotW * (2 / 3);

  const canvasW = STRIP_PX;
  const canvasH = PAD + rows * slotH + (rows - 1) * GAP + FOOTER_H * 2 + PAD;

  const canvas  = document.createElement("canvas");
  canvas.width  = canvasW;
  canvas.height = canvasH;
  const ctx     = canvas.getContext("2d");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvasW, canvasH);

  // Draw background image if one was chosen
  if (bgSrc) {
    await new Promise((res) => {
      const bg       = new Image();
      bg.crossOrigin = "anonymous";
      bg.onload      = () => { ctx.drawImage(bg, 0, 0, canvasW, canvasH); res(); };
      bg.onerror     = res;
      bg.src         = bgSrc;
    });
  }

  await Promise.all(
    photos.map((src, i) => new Promise((res) => {
      if (!src) { res(); return; }
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x   = PAD + col * (slotW + GAP);
      const y   = PAD + row * (slotH + GAP);
      const img = new Image();
      img.onload = () => {
        const imgRatio  = img.naturalWidth / img.naturalHeight;
        const slotRatio = slotW / slotH;
        let sw, sh, sx, sy;
        if (imgRatio > slotRatio) {
          sh = img.naturalHeight; sw = sh * slotRatio;
          sy = 0; sx = (img.naturalWidth - sw) / 2;
        } else {
          sw = img.naturalWidth; sh = sw / slotRatio;
          sx = 0; sy = (img.naturalHeight - sh) / 2;
        }
        ctx.drawImage(img, sx, sy, sw, sh, x, y, slotW, slotH);
        res();
      };
      img.onerror = res;
      img.src = src;
    }))
  );

  // ── Stickers — same placement logic as stickers_components.jsx ──────────────
  if (selectedSticker) {
    const stickerSrc = `/assets/stickers/${selectedSticker}.png`;
    const ZONES = [
      { top:  4, left:  4  },
      { top:  4, left: 96  },
      { top: 96, left:  4  },
      { top: 96, left: 96  },
      { top: 50, left:  4  },
      { top: 50, left: 96  },
    ];
    function seededRandom(seed) {
      let s = seed;
      return () => { s = (s * 1664525 + 1013904223) & 0xffffffff; return (s >>> 0) / 0xffffffff; };
    }
    function strToSeed(str) {
      let h = 0;
      for (let i = 0; i < str.length; i++) h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
      return Math.abs(h);
    }
    const rand      = seededRandom(strToSeed(selectedSticker));
    const shuffled  = [...ZONES].sort(() => rand() - 0.5);
    const placements = shuffled.slice(0, 4).map((zone) => ({
      top:    zone.top  + (rand() - 0.5) * 6,
      left:   zone.left + (rand() - 0.5) * 6,
      rotate: -40 + rand() * 80,
      scale:  1.0,
    }));
    const stickerSize = canvasW * 0.34;

    await new Promise((res) => {
      const img       = new Image();
      img.crossOrigin = "anonymous";
      img.onload      = () => {
        for (const p of placements) {
          const cx = (p.left / 100) * canvasW;
          const cy = (p.top  / 100) * canvasH;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate((p.rotate * Math.PI) / 180);
          ctx.scale(p.scale, p.scale);
          ctx.drawImage(img, -stickerSize / 2, -stickerSize / 2, stickerSize, stickerSize);
          ctx.restore();
        }
        res();
      };
      img.onerror = res;
      img.src     = stickerSrc;
    });
  }

  const fontSize = 11 * SCALE;
  ctx.font         = `${fontSize}px 'Press Start 2P', monospace`;
  ctx.fillStyle    = "#8198ed";
  ctx.textAlign    = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(footerText ?? "OmoideCam", canvasW / 2, canvasH - FOOTER_H);

  return new Promise((res) => canvas.toBlob(res, "image/png"));
}

// ── Fetch each signed Cloudinary URL through the proxy → blob URL ─────────────
async function proxifyUrls(signedUrls) {
  return Promise.all(
    signedUrls.map(async (url, i) => {
      const res = await fetch("/api/proxy-download", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ url }),
      });
      if (!res.ok) {
        // Log the actual error body so we can see what's wrong
        const errText = await res.text().catch(() => "no body");
        console.error(`❌ Proxy failed for photo ${i + 1}:`, res.status, errText);
        throw new Error(`Photo ${i + 1} failed (${res.status}): ${errText}`);
      }
      const blob = await res.blob();
      return URL.createObjectURL(blob);
    })
  );
}

function DownloadPageInner() {
  const searchParams  = useSearchParams();
  const [signedUrls,      setSignedUrls]      = useState([]);
  const [cols,            setCols]            = useState(1);
  const [footerText,      setFooterText]      = useState("OmoideCam");
  const [selectedSticker, setSelectedSticker] = useState(null);
  const [bgSrc,           setBgSrc]           = useState(null);
  const [error,           setError]           = useState(null);
  const [loading,         setLoading]         = useState(true);
  const [compositing,     setCompositing]     = useState(false);

  useEffect(() => {
    const token = searchParams.get("token");
    if (!token) { setError("No download token found."); setLoading(false); return; }

    fetch(`/api/generate-download-token?token=${token}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.error) throw new Error(data.error);
        setSignedUrls(data.signedUrls ?? []);
        setCols(data.cols ?? 1);
        setFooterText(data.footerText ?? "OmoideCam");
        setSelectedSticker(data.selectedSticker ?? null);
        setBgSrc(data.bgSrc ?? null);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [searchParams]);

  async function handleDownload() {
    if (!signedUrls.length) return;
    setCompositing(true);
    setError(null);

    let blobUrls = [];
    try {
      // Step 1: fetch all photos through proxy → blob URLs (no CORS)
      blobUrls = await proxifyUrls(signedUrls);

      // Step 2: composite onto canvas — must complete before revoking blob URLs
      const blob = await compositeStrip({
        photos:          blobUrls,
        cols,
        footerText,
        selectedSticker,
        bgSrc,
      });

      // Step 3: revoke blob URLs NOW — canvas is done with them
      blobUrls.forEach((u) => URL.revokeObjectURL(u));
      blobUrls = [];

      // Step 4: trigger download
      const url = URL.createObjectURL(blob);
      const a   = document.createElement("a");
      a.href    = url;
      a.download = "omoidecam_strip.png";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

    } catch (err) {
      // Only revoke on error — on success they're already cleared above
      blobUrls.forEach((u) => URL.revokeObjectURL(u));
      setError("Download failed: " + err.message);
    } finally {
      setCompositing(false);
    }
  }

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap');

        .dl-page {
          min-height: 100vh;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 32px 20px;
          font-family: 'Press Start 2P', monospace;
          box-sizing: border-box;
          gap: 28px;
        }

        .dl-title {
          font-size: clamp(0.9rem, 4vw, 1.4rem);
          color: #5b7fcb;
          text-shadow: 0 3px 0px #a8c4f0;
          letter-spacing: 2px;
          text-align: center;
          margin: 0;
        }

        .dl-subtitle {
          font-size: clamp(0.3rem, 2vw, 0.5rem);
          color: #8792c4;
          letter-spacing: 1px;
          text-align: center;
          line-height: 2.2;
          margin: 0;
          white-space: pre-line;
        }

        .dl-btn-portal {
          background: #ffffff;
          clip-path: polygon(
            6px 0%, calc(100% - 6px) 0%, 100% 6px,
            100% calc(100% - 6px), calc(100% - 6px) 100%,
            6px 100%, 0% calc(100% - 6px), 0% 6px
          );
          padding: 5px;
          width: clamp(240px, 80vw, 340px);
        }

        .dl-btn {
          width: 100%;
          background: #8198ed;
          border: none;
          cursor: pointer;
          padding: 16px 24px;
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.45rem, 2.5vw, 0.7rem);
          color: #ffffff;
          letter-spacing: 2px;
          clip-path: polygon(
            5px 0%, calc(100% - 5px) 0%, 100% 5px,
            100% calc(100% - 5px), calc(100% - 5px) 100%,
            5px 100%, 0% calc(100% - 5px), 0% 5px
          );
          box-shadow: 4px 4px 0px #5b6fbc, 8px 8px 0px rgba(91,111,188,0.25);
          transition: background 0.08s, transform 0.08s;
          text-align: center;
          white-space: nowrap;
        }

        .dl-btn:active:not(:disabled) {
          background: #7088e0;
          transform: translate(2px, 2px);
          box-shadow: 1px 1px 0px #5b6fbc;
        }

        .dl-btn:disabled {
          opacity: 0.5;
          cursor: default;
        }

        .dl-spinner {
          width: 36px; height: 36px;
          border: 3px solid #d4dcf7;
          border-top-color: #8198ed;
          border-radius: 50%;
          animation: dlSpin 0.7s linear infinite;
        }

        @keyframes dlSpin { to { transform: rotate(360deg); } }

        .dl-progress {
          font-size: clamp(0.28rem, 1.8vw, 0.44rem);
          color: #8792c4;
          letter-spacing: 1px;
          text-align: center;
          animation: dlFade 0.8s ease-in-out infinite alternate;
        }

        @keyframes dlFade {
          0%   { opacity: 0.5; }
          100% { opacity: 1; }
        }

        .dl-error {
          font-size: clamp(0.35rem, 2.5vw, 0.55rem);
          color: #ed8181;
          text-align: center;
          letter-spacing: 1px;
          line-height: 2;
          max-width: 300px;
          background: #fff0f0;
          border: 2px solid #f0c0c0;
          border-radius: 10px;
          padding: 14px 18px;
        }

        .dl-logo {
          font-size: clamp(0.4rem, 2.2vw, 0.65rem);
          color: #b3c1ff;
          letter-spacing: 3px;
        }
      `}</style>

      <main className="dl-page">
        <h1 className="dl-title">OmoideCam</h1>
        <p className="dl-subtitle">{"Your photo strip is ready!\nTap the button to save it."}</p>

        {loading && <div className="dl-spinner" />}

        {error && <div className="dl-error">{error}</div>}

        {!loading && !error && signedUrls.length > 0 && (
          <>
            <div className="dl-btn-portal">
              <button
                className="dl-btn"
                onClick={handleDownload}
                disabled={compositing}
              >
                {compositing ? "Preparing..." : "Download Photostrip"}
              </button>
            </div>
            {compositing && (
              <span className="dl-progress">Building your strip...</span>
            )}
          </>
        )}

        <span className="dl-logo">✦ omoidecam ✦</span>
      </main>
    </>
  );
}

export default function DownloadPage() {
  return (
    <Suspense fallback={null}>
      <DownloadPageInner />
    </Suspense>
  );
}