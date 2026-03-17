"use client";

import Image from "next/image";
import { getFilteredUrl, FILTERS } from "@/lib/cloudinary_filter";

// The order to display filters — matches the 15 from your spec
const FILTER_ORDER = [
  "none",
  "al_dente",
  "athena",
  "audrey",
  "aurora",
  "daguerre",
  "eucalyptus",
  "fes",
  "frost",
  "hairspray",
  "hokusai",
  "grayscale",
  "sepia",
  "blur",
  "sharpen",
  "pixelate",
];

// Cloudinary sample image used as the default preview for each filter
// Replace with a real publicId once you have uploads working
const PREVIEW_PUBLIC_ID = "samples/woman-on-a-football-field";

export default function FiltersComponent({ selectedFilter, onFilterSelect, userPhotoPublicId }) {
  // Use the first uploaded photo as preview if available, else fall back to sample
  const previewId = userPhotoPublicId || PREVIEW_PUBLIC_ID;

  return (
    <>
      <style>{`
        .fc-root {
          display: flex;
          flex-direction: column;
          gap: 0;
          width: 100%;
        }

        .fc-title {
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.9rem, 2.2vw, 1.4rem);
          color: #8198ed;
          margin: 0 0 clamp(8px, 1.2vw, 14px) 0;
          letter-spacing: 1px;
          text-shadow: 0 3px 0px #c4d0f8;
        }

        /* Outer scroll wrapper — scrolls horizontally when filters overflow */
        .fc-scroll-outer {
          width: 100%;
          overflow-x: auto;
          overflow-y: hidden;
          scrollbar-width: thin;
          scrollbar-color: #8198ed #d4dcf7;
          padding-bottom: 6px;
        }

        .fc-scroll-outer::-webkit-scrollbar {
          height: 6px;
        }
        .fc-scroll-outer::-webkit-scrollbar-track {
          background: #d4dcf7;
          border-radius: 999px;
        }
        .fc-scroll-outer::-webkit-scrollbar-thumb {
          background: #8198ed;
          border-radius: 999px;
        }

        /* The grid itself — 2 rows, auto columns, never wraps to more rows */
        .fc-grid {
          display: grid;
          grid-template-rows: repeat(2, 1fr);
          grid-auto-flow: column;
          grid-auto-columns: clamp(72px, 10vw, 100px);
          gap: clamp(6px, 1vw, 10px);
          width: max-content; /* lets it grow past parent width → triggers scroll */
        }

        .fc-item {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: clamp(4px, 0.6vw, 7px);
          cursor: pointer;
        }

        .fc-thumb {
          position: relative;
          width: clamp(72px, 10vw, 100px);
          height: clamp(72px, 10vw, 100px);
          border-radius: 6px;
          border: 2.5px solid #b3c1ff;
          background: #dde4f8;
          overflow: hidden;
          transition: border-color 0.15s, transform 0.15s, box-shadow 0.15s;
          flex-shrink: 0;
        }

        .fc-item:hover .fc-thumb {
          border-color: #8198ed;
          transform: scale(1.06);
          box-shadow: 0 3px 10px rgba(129, 152, 237, 0.35);
        }

        .fc-item--active .fc-thumb {
          border-color: #8198ed;
          border-width: 3px;
          box-shadow: 0 0 0 3px rgba(129, 152, 237, 0.3),
                      0 3px 12px rgba(129, 152, 237, 0.4);
          transform: scale(1.06);
        }

        /* Checkmark badge on active */
        .fc-thumb-check {
          position: absolute;
          top: 4px; right: 4px;
          width: clamp(14px, 1.8vw, 20px);
          height: clamp(14px, 1.8vw, 20px);
          background: #8198ed;
          border-radius: 50%;
          display: flex; align-items: center; justify-content: center;
          z-index: 5;
          animation: fcCheckPop 0.2s cubic-bezier(0.34, 1.56, 0.64, 1) both;
        }

        @keyframes fcCheckPop {
          0%   { transform: scale(0); opacity: 0; }
          100% { transform: scale(1); opacity: 1; }
        }

        .fc-thumb-check svg {
          width: 60%; height: 60%;
          stroke: #ffffff; stroke-width: 2.5;
          fill: none;
        }

        .fc-label {
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.22rem, 0.65vw, 0.38rem);
          color: #8792c4;
          text-align: center;
          letter-spacing: 0.5px;
          line-height: 1.4;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          max-width: 100%;
          transition: color 0.15s;
        }

        .fc-item--active .fc-label {
          color: #5b7fcb;
        }

        /* Empty thumb placeholder (before images load) */
        .fc-thumb-placeholder {
          width: 100%; height: 100%;
          background: linear-gradient(135deg, #dde4f8 0%, #c8d3f5 100%);
          animation: fcShimmer 1.6s ease-in-out infinite;
        }

        @keyframes fcShimmer {
          0%, 100% { opacity: 0.7; }
          50%       { opacity: 1; }
        }
      `}</style>

      <div className="fc-root">
        <h2 className="fc-title">Filters</h2>

        <div className="fc-scroll-outer">
          <div className="fc-grid">
            {FILTER_ORDER.map((filterId) => {
              const filter  = FILTERS[filterId];
              const isActive = selectedFilter === filterId;
              const thumbUrl = getFilteredUrl(previewId, filterId, { width: 200 });

              return (
                <div
                  key={filterId}
                  className={`fc-item${isActive ? " fc-item--active" : ""}`}
                  onClick={() => onFilterSelect(filterId)}
                  title={filter?.label ?? "Original"}
                >
                  <div className="fc-thumb">
                    <Image
                      src={thumbUrl}
                      alt={filter?.label ?? "Original"}
                      fill
                      sizes="100px"
                      style={{ objectFit: "cover" }}
                      // Show placeholder while loading
                      placeholder="empty"
                    />
                    {isActive && (
                      <div className="fc-thumb-check">
                        <svg viewBox="0 0 12 12">
                          <polyline points="2,6 5,9 10,3" />
                        </svg>
                      </div>
                    )}
                  </div>
                  <span className="fc-label">{filter?.label ?? "Original"}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </>
  );
}