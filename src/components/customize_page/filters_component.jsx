"use client";

import { useRef } from "react";
import { FILTERS, FILTER_ORDER } from "@/lib/filters";
import {
  ADJUSTMENT_CONTROLS,
  DEFAULT_ADJUSTMENTS,
  hasActiveAdjustments,
} from "@/lib/photo_adjustments";

const FALLBACK_PREVIEW = "/assets/images/placeholder_image.png";

export default function FiltersComponent({
  selectedFilter,
  onFilterSelect,
  previewPhoto,
  adjustments = DEFAULT_ADJUSTMENTS,
  showAdjustments = false,
  onToggleAdjustments,
  onAdjustmentChange,
  onResetAdjustments,
}) {
  const scrollRef = useRef(null);
  const thumbSrc = previewPhoto || FALLBACK_PREVIEW;
  const anyModified = hasActiveAdjustments(adjustments);
  const activeFilterLabel = FILTERS[selectedFilter]?.label ?? "Original";

  function scrollByDir(dir) {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(260, el.clientWidth * 0.65), behavior: "smooth" });
  }

  function handleWheel(e) {
    const el = scrollRef.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      const atStart = el.scrollLeft <= 0 && e.deltaY < 0;
      const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 1 && e.deltaY > 0;
      if (!atStart && !atEnd) {
        e.preventDefault();
        el.scrollLeft += e.deltaY;
      }
    }
  }

  function formatVal(v) {
    if (v > 0) return `+${v}`;
    return String(v);
  }

  return (
    <>
      <style>{`
        .fc-root {
          display: flex;
          flex-direction: column;
          gap: 0;
          width: 100%;
        }

        .fc-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin: 0 0 14px 0;
        }

        .fc-header-left {
          display: flex;
          align-items: center;
          gap: 10px;
          flex-wrap: wrap;
        }

        .fc-title {
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(1rem, 2.2vw, 1.5rem);
          color: #5b7fcb;
          margin: 0;
          letter-spacing: 1px;
          text-shadow: 0 3px 0px #c4d0f8;
        }

        .fc-tune-pill {
          background: #ffffff;
          border: 2px solid #9db0f2;
          border-radius: 999px;
          padding: 5px 12px;
          font-family: var(--font-geist-sans), system-ui, sans-serif;
          font-size: 0.82rem;
          font-weight: 700;
          color: #4660b8;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 5px;
          transition: background 0.12s, border-color 0.12s, color 0.12s;
        }

        .fc-tune-pill:hover {
          background: #e4ecff;
          border-color: #6c84e8;
        }

        .fc-tune-pill--open {
          background: #5c76e0;
          border-color: #465fc7;
          color: #ffffff;
        }

        .fc-nav {
          display: flex;
          align-items: center;
          gap: 6px;
          flex-shrink: 0;
        }

        .fc-nav-btn {
          width: 34px;
          height: 34px;
          border-radius: 8px;
          border: 2px solid #8198ed;
          background: #ffffff;
          color: #4660b8;
          font-size: 1.2rem;
          font-weight: 700;
          line-height: 1;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 2px 0 #b3c1ff;
          transition: background 0.12s, transform 0.1s;
        }

        .fc-nav-btn:hover {
          background: #e3eaff;
          transform: translateY(-1px);
        }

        /* Horizontal scroll container */
        .fc-scroll-outer {
          width: 100%;
          overflow-x: auto;
          overflow-y: hidden;
          scrollbar-width: thin;
          scrollbar-color: #6c84e8 #d4dcf7;
          padding: 4px 2px 12px 2px;
          -webkit-overflow-scrolling: touch;
        }

        .fc-scroll-outer::-webkit-scrollbar {
          height: 8px;
        }
        .fc-scroll-outer::-webkit-scrollbar-track {
          background: #d4dcf7;
          border-radius: 999px;
        }
        .fc-scroll-outer::-webkit-scrollbar-thumb {
          background: #6c84e8;
          border-radius: 999px;
        }

        /* 2x scaled 2-row horizontal grid */
        .fc-grid {
          display: grid;
          grid-template-rows: repeat(2, auto);
          grid-auto-flow: column;
          grid-auto-columns: clamp(128px, 14vw, 176px);
          gap: clamp(12px, 1.4vw, 18px);
          width: max-content;
        }

        .fc-item {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 8px;
          cursor: pointer;
        }

        .fc-thumb {
          position: relative;
          width: clamp(128px, 14vw, 176px);
          height: clamp(128px, 14vw, 176px);
          border-radius: 10px;
          border: 3px solid #a8b8f5;
          background: #dde4f8;
          overflow: hidden;
          transition: border-color 0.15s, transform 0.15s, box-shadow 0.15s;
          flex-shrink: 0;
        }

        .fc-thumb-img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
        }

        .fc-item:hover .fc-thumb {
          border-color: #6c84e8;
          transform: scale(1.03);
          box-shadow: 0 5px 14px rgba(108, 132, 232, 0.35);
        }

        .fc-item--active .fc-thumb {
          border-color: #5b75e0;
          border-width: 3.5px;
          box-shadow: 0 0 0 3px rgba(108, 132, 232, 0.32),
                      0 5px 16px rgba(108, 132, 232, 0.4);
          transform: scale(1.03);
        }

        .fc-thumb-check {
          position: absolute;
          top: 8px; right: 8px;
          width: 26px;
          height: 26px;
          background: #5b75e0;
          border: 2px solid #ffffff;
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
          stroke: #ffffff; stroke-width: 2.8;
          fill: none;
        }

        .fc-label {
          font-family: var(--font-geist-sans), system-ui, sans-serif;
          font-size: clamp(0.84rem, 1.1vw, 0.98rem);
          font-weight: 700;
          color: #46578f;
          text-align: center;
          line-height: 1.25;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          max-width: 100%;
          transition: color 0.15s;
        }

        .fc-item--active .fc-label {
          color: #2f48a8;
        }

        /* ════════════════════════════════════════════════════
           ADJUSTABLE FILTER SLIDERS PANEL (appears below filters)
        ════════════════════════════════════════════════════ */
        .fc-adj-panel {
          margin-top: 14px;
          background: #ffffff;
          border: 2.5px solid #a8b8f5;
          border-radius: 14px;
          padding: clamp(14px, 2vw, 20px);
          box-shadow: 0 6px 18px rgba(100, 120, 190, 0.14);
          display: flex;
          flex-direction: column;
          gap: 14px;
          animation: fcAdjReveal 0.24s cubic-bezier(0.34, 1.4, 0.64, 1) both;
        }

        @keyframes fcAdjReveal {
          0%   { opacity: 0; transform: translateY(-6px); }
          100% { opacity: 1; transform: translateY(0); }
        }

        .fc-adj-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          flex-wrap: wrap;
        }

        .fc-adj-title {
          font-family: var(--font-geist-sans), system-ui, sans-serif;
          font-size: 0.98rem;
          font-weight: 800;
          color: #364b94;
          margin: 0;
        }

        .fc-adj-subtitle {
          font-family: var(--font-geist-sans), system-ui, sans-serif;
          font-size: 0.8rem;
          font-weight: 600;
          color: #5c6ea3;
          margin: 2px 0 0 0;
        }

        .fc-adj-head-btns {
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .fc-adj-reset {
          background: #eef2ff;
          border: 2px solid #b3c1ff;
          border-radius: 8px;
          padding: 5px 12px;
          font-family: var(--font-geist-sans), system-ui, sans-serif;
          font-size: 0.82rem;
          font-weight: 700;
          color: #4660b8;
          cursor: pointer;
          transition: background 0.12s, border-color 0.12s;
        }

        .fc-adj-reset:hover:not(:disabled) {
          background: #fce8e8;
          border-color: #e07272;
          color: #c93b3b;
        }

        .fc-adj-reset:disabled {
          opacity: 0.45;
          cursor: default;
        }

        .fc-adj-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 12px 22px;
        }

        @media (max-width: 600px) {
          .fc-adj-grid {
            grid-template-columns: 1fr;
            gap: 12px;
          }
        }

        .fc-slider-row {
          display: flex;
          flex-direction: column;
          gap: 5px;
        }

        .fc-slider-meta {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
        }

        .fc-slider-label {
          background: none;
          border: none;
          padding: 0;
          font-family: var(--font-geist-sans), system-ui, sans-serif;
          font-size: 0.88rem;
          font-weight: 700;
          color: #3c4f8a;
          cursor: pointer;
          text-align: left;
        }

        .fc-slider-label:hover {
          color: #5b75e0;
          text-decoration: underline;
        }

        .fc-slider-val {
          font-family: var(--font-geist-sans), system-ui, sans-serif;
          font-size: 0.8rem;
          font-weight: 800;
          color: #5e6fa3;
          background: #f0f3ff;
          border-radius: 6px;
          padding: 1px 8px;
          min-width: 38px;
          text-align: center;
        }

        .fc-slider-val--active {
          background: #5c76e0;
          color: #ffffff;
        }

        .fc-slider-input {
          width: 100%;
          accent-color: #5c76e0;
          height: 6px;
          cursor: pointer;
          margin: 0;
        }

        @media (max-width: 768px) {
          .fc-nav { display: none; }
        }
      `}</style>

      <div className="fc-root">
        <div className="fc-header">
          <div className="fc-header-left">
            <h2 className="fc-title">Filters</h2>
            <button
              type="button"
              className={`fc-tune-pill${showAdjustments ? " fc-tune-pill--open" : ""}`}
              onClick={() => onToggleAdjustments?.()}
              aria-expanded={showAdjustments}
            >
              <span>Adjust{anyModified ? " •" : ""}</span>
            </button>
          </div>
          <div className="fc-nav">
            <button
              type="button"
              className="fc-nav-btn"
              onClick={() => scrollByDir(-1)}
              aria-label="Scroll filters left"
            >
              ‹
            </button>
            <button
              type="button"
              className="fc-nav-btn"
              onClick={() => scrollByDir(1)}
              aria-label="Scroll filters right"
            >
              ›
            </button>
          </div>
        </div>

        <div
          ref={scrollRef}
          className="fc-scroll-outer"
          onWheel={handleWheel}
        >
          <div className="fc-grid">
            {FILTER_ORDER.map((filterId) => {
              const filter = FILTERS[filterId];
              const isActive = selectedFilter === filterId;

              return (
                <div
                  key={filterId}
                  className={`fc-item${isActive ? " fc-item--active" : ""}`}
                  onClick={() => onFilterSelect(filterId)}
                  title={filter?.label ?? "Original"}
                >
                  <div className="fc-thumb">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={thumbSrc}
                      alt={filter?.label ?? "Original"}
                      className="fc-thumb-img"
                      style={{
                        filter: filter?.css || "none",
                        imageRendering: filterId === "pixelate" ? "pixelated" : "auto",
                      }}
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

        {/* Adjustable Filter Controls — revealed below after selecting a filter */}
        {showAdjustments && (
          <div className="fc-adj-panel">
            <div className="fc-adj-head">
              <div>
                <p className="fc-adj-title">Fine-Tune ({activeFilterLabel})</p>
                <p className="fc-adj-subtitle">Click any label to reset that slider to 0</p>
              </div>
              <div className="fc-adj-head-btns">
                <button
                  type="button"
                  className="fc-adj-reset"
                  disabled={!anyModified}
                  onClick={() => onResetAdjustments?.()}
                >
                  Reset All
                </button>
                <button
                  type="button"
                  className="fc-adj-reset"
                  onClick={() => onToggleAdjustments?.()}
                >
                  Hide
                </button>
              </div>
            </div>

            <div className="fc-adj-grid">
              {ADJUSTMENT_CONTROLS.map((ctrl) => {
                const val = adjustments?.[ctrl.key] ?? 0;
                return (
                  <div key={ctrl.key} className="fc-slider-row">
                    <div className="fc-slider-meta">
                      <button
                        type="button"
                        className="fc-slider-label"
                        onClick={() => onAdjustmentChange?.(ctrl.key, 0)}
                        title={`Reset ${ctrl.label} to 0`}
                      >
                        {ctrl.label}
                      </button>
                      <span
                        className={`fc-slider-val${val !== 0 ? " fc-slider-val--active" : ""}`}
                      >
                        {formatVal(val)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={ctrl.min}
                      max={ctrl.max}
                      step="1"
                      value={val}
                      aria-label={ctrl.label}
                      className="fc-slider-input"
                      onChange={(e) =>
                        onAdjustmentChange?.(ctrl.key, parseInt(e.target.value, 10))
                      }
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
