"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Image from "next/image";
import LivePhotoComponents from "@/components/camera_page/live_photo_components";
import {
  saveStripPhotos,
  saveCameraDraft,
  loadCameraDraft,
} from "@/lib/session_storage";

const SPARKLE_SIZES = [60, 75, 90, 107, 85, 70, 95, 80];
const CLOUD_SIZES   = [180, 220, 260, 290, 320, 359, 200, 240];

function r(min, max) { return min + Math.random() * (max - min); }

function generateDecorations() {
  return [
    ...Array.from({ length: 5 }, () => ({
      src: "sparkle_icon.png",
      top:  `${r(0, 100)}vh`,
      left: `${r(-2, 98)}%`,
      size: SPARKLE_SIZES[Math.floor(Math.random() * SPARKLE_SIZES.length)],
      flip: Math.random() > 0.5,
      duration: r(4, 8),
      distance: r(12, 28),
      delay: -r(0, 8),
    })),
    ...Array.from({ length: 10 }, () => ({
      src: "pixel_cloud_icon.png",
      top:  `${r(0, 100)}vh`,
      left: `${r(-4, 98)}%`,
      size: CLOUD_SIZES[Math.floor(Math.random() * CLOUD_SIZES.length)],
      flip: Math.random() > 0.5,
      duration: r(6, 14),
      distance: r(40, 110),
      delay: -r(0, 14),
    })),
  ];
}

function CameraPageInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [decorations, setDecorations] = useState([]);
  const [photos, setPhotos] = useState([]);

  // Parse layout from URL params
  const layoutId     = searchParams.get("layout") || "2x6-4";
  const layoutCols   = parseInt(searchParams.get("cols") || "1");
  const layoutPhotos = parseInt(searchParams.get("photos") || "4");

  const layout = { id: layoutId, cols: layoutCols, photos: layoutPhotos };

  useEffect(() => {
    setDecorations(generateDecorations());
  }, []);

  // Restore in-progress camera shots if user reloads /camera in the same browser session
  useEffect(() => {
    let active = true;
    loadCameraDraft(layoutId).then((draft) => {
      if (active && draft.length > 0) {
        setPhotos(draft.slice(0, layoutPhotos));
      }
    });
    return () => {
      active = false;
    };
  }, [layoutId, layoutPhotos]);

  function handlePhotoTaken(dataUrl) {
    setPhotos(prev => {
      if (prev.length >= layout.photos) return prev;
      const next = [...prev, dataUrl];
      saveCameraDraft(layout.id, next);
      return next;
    });
  }

  function handleRetake() {
    setPhotos(prev => {
      const next = prev.slice(0, -1);
      saveCameraDraft(layout.id, next);
      return next;
    });
  }

  async function handleConfirm() {
    await saveStripPhotos(photos, layout);
    await saveCameraDraft(layout.id, []);
    const params = new URLSearchParams({
      layout: layout.id,
      cols:   String(layout.cols),
      photos: String(layout.photos),
    });
    router.push(`/customize?${params.toString()}`);
  }

  return (
    <>
      <style>{`
        .cam-page {
          position: fixed;
          inset: 0;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          overflow: hidden;
        }

        @keyframes camPagePopIn {
          0%   { opacity: 0; transform: scale(0.92); }
          60%  { opacity: 1; transform: scale(1.03); }
          100% { opacity: 1; transform: scale(1); }
        }

        .cam-deco-layer {
          position: fixed;
          top: 0; left: 0;
          width: 100%; height: 100%;
          z-index: 0;
          pointer-events: none;
          overflow: hidden;
        }

        .cam-deco {
          position: absolute;
          pointer-events: none;
          user-select: none;
          object-fit: contain;
        }

        @keyframes camDecoFloatY {
          0%   { transform: translateY(0); }
          50%  { transform: translateY(var(--dist)); }
          100% { transform: translateY(0); }
        }
        @keyframes camDecoFloatYFlip {
          0%   { transform: scaleX(-1) translateY(0); }
          50%  { transform: scaleX(-1) translateY(var(--dist)); }
          100% { transform: scaleX(-1) translateY(0); }
        }
        img.cam-deco.cam-deco-animated {
          animation-name: camDecoFloatY;
          animation-timing-function: ease-in-out;
          animation-iteration-count: infinite;
          animation-fill-mode: both;
        }
        img.cam-deco.cam-deco-animated.flipped { animation-name: camDecoFloatYFlip; }

        @media (max-width: 640px) {
          .cam-deco { opacity: 0.4; }
        }

        .cam-content-layer {
          position: relative;
          z-index: 1;
          width: 100%;
          height: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: clamp(8px, 1.5vw, 16px);
          box-sizing: border-box;
          animation: camPagePopIn 0.35s cubic-bezier(0.34, 1.56, 0.64, 1) both;
        }

        .cam-content-wrapper {
          display: flex;
          flex-direction: row;
          align-items: flex-start;
          gap: clamp(12px, 2vw, 24px);
          width: 100%;
          max-width: none;
        }

        @media (max-width: 768px) {
          .cam-content-wrapper {
            flex-direction: column;
            align-items: center;
            overflow-y: auto;
            max-height: 100vh;
            padding-bottom: 20px;
          }
        }
      `}</style>

      <main className="cam-page">
        <div className="cam-deco-layer">
          {decorations.map((d, i) => (
            <Image
              key={i}
              src={`/assets/icons/${d.src}`}
              alt=""
              width={d.size}
              height={d.size}
              className={`cam-deco cam-deco-animated${d.flip ? " flipped" : ""}`}
              style={Object.assign({
                top: d.top,
                left: d.left,
                width: d.size,
                height: d.size,
                animationDuration: `${d.duration}s`,
                animationDelay: `${d.delay}s`,
              }, { "--dist": `-${d.distance}px` })}
            />
          ))}
        </div>

        <div className="cam-content-layer">
          <LivePhotoComponents
            layout={layout}
            photos={photos}
            onPhotoTaken={handlePhotoTaken}
            onRetake={handleRetake}
            onConfirm={handleConfirm}
          />
        </div>
      </main>
    </>
  );
}

export default function CameraPage() {
  return (
    <Suspense fallback={null}>
      <CameraPageInner />
    </Suspense>
  );
}