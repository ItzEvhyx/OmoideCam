"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";

function DownloadPageInner() {
  const searchParams = useSearchParams();
  const [urls,    setUrls]    = useState([]);
  const [error,   setError]   = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = searchParams.get("token");
    if (!token) { setError("No download token found."); setLoading(false); return; }

    // Resolve token → signed URLs via the GET endpoint
    fetch(`/api/generate-download-token?token=${token}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.error) throw new Error(data.error);
        setUrls(data.signedUrls ?? []);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [searchParams]);

  async function handleDownload(url, idx) {
    try {
      const res = await fetch(`/api/proxy-download?url=${encodeURIComponent(url)}`);
      if (!res.ok) {
        setError("Link expired. Please generate a new QR code.");
        return;
      }
      const blob = await res.blob();
      const a    = document.createElement("a");
      a.href     = URL.createObjectURL(blob);
      a.download = `omoidecam_photo_${idx + 1}.png`;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch {
      setError("Download failed. Please try again.");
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
          gap: 24px;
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
          line-height: 2;
          margin: 0;
          white-space: pre-line;
        }

        .dl-grid {
          display: flex;
          flex-direction: column;
          gap: 14px;
          width: 100%;
          max-width: 340px;
        }

        .dl-btn-portal {
          background: #ffffff;
          clip-path: polygon(
            6px 0%, calc(100% - 6px) 0%, 100% 6px,
            100% calc(100% - 6px), calc(100% - 6px) 100%,
            6px 100%, 0% calc(100% - 6px), 0% 6px
          );
          padding: 5px;
          width: 100%;
        }

        .dl-btn {
          width: 100%;
          background: #8198ed;
          border: none;
          cursor: pointer;
          padding: 14px 20px;
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.45rem, 2.5vw, 0.7rem);
          color: #ffffff;
          letter-spacing: 2px;
          clip-path: polygon(
            5px 0%, calc(100% - 5px) 0%, 100% 5px,
            100% calc(100% - 5px), calc(100% - 5px) 100%,
            5px 100%, 0% calc(100% - 5px), 0% 5px
          );
          box-shadow: 4px 4px 0px #5b6fbc;
          transition: background 0.08s, transform 0.08s;
          text-align: center;
        }

        .dl-btn:active {
          background: #7088e0;
          transform: translate(2px, 2px);
          box-shadow: 1px 1px 0px #5b6fbc;
        }

        .dl-spinner {
          width: 36px; height: 36px;
          border: 3px solid #d4dcf7;
          border-top-color: #8198ed;
          border-radius: 50%;
          animation: dlSpin 0.7s linear infinite;
        }

        @keyframes dlSpin { to { transform: rotate(360deg); } }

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
          margin-top: 8px;
        }
      `}</style>

      <main className="dl-page">
        <h1 className="dl-title">OmoideCam</h1>
        <p className="dl-subtitle">{"Your photo strip is ready!\nTap below to save to your device."}</p>

        {loading && <div className="dl-spinner" />}

        {error && <div className="dl-error">{error}</div>}

        {!loading && !error && urls.length > 0 && (
          <div className="dl-grid">
            {urls.map((url, i) => (
              <div key={i} className="dl-btn-portal">
                <button className="dl-btn" onClick={() => handleDownload(url, i)}>
                  {urls.length === 1 ? "Save Photo Strip" : `Save Photo ${i + 1}`}
                </button>
              </div>
            ))}
          </div>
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