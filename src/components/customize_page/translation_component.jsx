"use client";

const TRANSLATIONS = [
  { id: "en",  label: "OmoideCam",       lang: "English"  },
  { id: "zh",  label: "思忆相机",          lang: "Chinese"  },
  { id: "ko",  label: "오모이드캠",         lang: "Korean"   },
  { id: "ja",  label: "おもいでカメラ",      lang: "Japanese" },
  { id: "bay", label: "ᜂᜋᜓᜁᜇᜒᜃ᜔ᜀᜋ᜔",   lang: "Baybayin" },
];

export const FOOTER_COLORS = [
  { id: "periwinkle", label: "OmoideCam Blue", hex: "#8198ed" },
  { id: "white",      label: "White",          hex: "#ffffff" },
  { id: "charcoal",   label: "Black",          hex: "#1f2433" },
  { id: "pink",       label: "Soft Pink",      hex: "#f48fb1" },
  { id: "cherry",     label: "Cherry Red",     hex: "#e05263" },
  { id: "gold",       label: "Warm Gold",      hex: "#e5a93c" },
  { id: "mint",       label: "Mint Green",     hex: "#4aa87c" },
  { id: "sky",        label: "Sky Blue",       hex: "#4b9be0" },
  { id: "navy",       label: "Deep Indigo",    hex: "#364b94" },
  { id: "cocoa",      label: "Cocoa Brown",    hex: "#7d5a4f" },
];

export default function TranslationComponent({
  selectedTranslation,
  onTranslationSelect,
  footerColor = "#8198ed",
  onFooterColorSelect,
}) {
  const isPresetColor = FOOTER_COLORS.some(
    (c) => c.hex.toLowerCase() === (footerColor || "").toLowerCase()
  );

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap');
        @import url('https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@700&family=Noto+Sans+KR:wght@700&family=Noto+Sans+SC:wght@700&display=swap');

        .tr-root {
          display: flex;
          flex-direction: column;
          width: 100%;
          gap: 18px;
        }

        .tr-title {
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(1rem, 2.2vw, 1.5rem);
          color: #5b7fcb;
          margin: 0;
          letter-spacing: 1px;
          text-shadow: 0 3px 0px #c4d0f8;
        }

        /* Balanced 2-row layout: Row 1 has 3 items (span 2 each), Row 2 has 2 items (span 3 each) */
        .tr-grid {
          display: grid;
          grid-template-columns: repeat(6, minmax(0, 1fr));
          gap: clamp(10px, 1.4vw, 16px);
          width: 100%;
          max-width: 720px;
        }

        .tr-pill {
          display: flex;
          align-items: center;
          justify-content: center;
          background: #92a6f2;
          border: 2px solid #7c93e8;
          border-radius: 14px;
          padding: clamp(12px, 1.5vw, 18px) clamp(10px, 1.6vw, 20px);
          cursor: pointer;
          font-size: clamp(0.95rem, 1.5vw, 1.25rem);
          font-weight: 700;
          color: #ffffff;
          letter-spacing: 0.5px;
          text-align: center;
          line-height: 1.3;
          transition: background 0.12s, transform 0.12s cubic-bezier(0.34,1.56,0.64,1),
                      box-shadow 0.12s;
          box-shadow: 0 4px 0px #6d83db;
          font-family: 'Noto Sans JP', 'Noto Sans KR', 'Noto Sans SC',
                       var(--font-geist-sans), sans-serif;
          white-space: nowrap;
          text-shadow: 0 1px 2px rgba(45, 62, 130, 0.25);
        }

        .tr-pill--row1 {
          grid-column: span 2;
        }

        .tr-pill--row2 {
          grid-column: span 3;
        }

        .tr-pill--en {
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.68rem, 1.15vw, 0.95rem);
        }

        .tr-pill--bay {
          font-family: 'Noto Sans Tagalog', sans-serif;
          font-size: clamp(1.1rem, 1.8vw, 1.45rem);
          letter-spacing: 1.5px;
        }

        .tr-pill:hover {
          background: #7d94ec;
          transform: translateY(-2px);
          box-shadow: 0 6px 0px #5e74cf;
        }

        .tr-pill:active {
          transform: translateY(1px);
          box-shadow: 0 1px 0px #5e74cf;
        }

        .tr-pill--active {
          background: #5c76e0;
          border-color: #465fc7;
          box-shadow: 0 4px 0px #4159bd,
                      0 0 0 3px rgba(92, 118, 224, 0.32);
          transform: translateY(-1px);
        }

        .tr-pill--active:hover {
          background: #4e69d9;
        }

        /* ── Text Color Swatches ── */
        .tr-color-section {
          display: flex;
          flex-direction: column;
          gap: 10px;
          width: 100%;
          max-width: 720px;
        }

        .tr-color-label {
          font-family: var(--font-geist-sans), system-ui, sans-serif;
          font-size: 0.95rem;
          font-weight: 800;
          color: #3f5394;
          margin: 0;
        }

        .tr-color-row {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 10px;
        }

        .tr-swatch {
          width: 40px;
          height: 40px;
          border-radius: 50%;
          border: 3px solid #c4d0f8;
          cursor: pointer;
          position: relative;
          padding: 0;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          transition: transform 0.14s cubic-bezier(0.34,1.56,0.64,1),
                      border-color 0.14s, box-shadow 0.14s;
          box-shadow: 0 2px 6px rgba(60, 80, 150, 0.18);
        }

        .tr-swatch:hover {
          transform: scale(1.12);
          border-color: #6c84e8;
        }

        .tr-swatch--active {
          border-color: #465fc7;
          box-shadow: 0 0 0 3px #ffffff, 0 0 0 6px #5c76e0;
          transform: scale(1.1);
        }

        .tr-swatch-custom {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          background: #ffffff;
          border: 2.5px solid #a8b8f5;
          border-radius: 999px;
          padding: 6px 12px 6px 8px;
          cursor: pointer;
          font-family: var(--font-geist-sans), system-ui, sans-serif;
          font-size: 0.86rem;
          font-weight: 700;
          color: #3c4f8a;
          transition: border-color 0.14s, background 0.14s;
        }

        .tr-swatch-custom:hover {
          background: #eef2ff;
          border-color: #5c76e0;
        }

        .tr-swatch-custom--active {
          border-color: #465fc7;
          box-shadow: 0 0 0 3px rgba(92, 118, 224, 0.28);
        }

        .tr-color-input {
          width: 24px;
          height: 24px;
          border: none;
          background: none;
          padding: 0;
          cursor: pointer;
          border-radius: 50%;
          overflow: hidden;
        }

        @media (max-width: 480px) {
          .tr-grid {
            gap: 8px;
          }

          .tr-pill {
            padding: 12px 6px;
            font-size: 0.9rem;
          }

          .tr-pill--en {
            font-size: 0.56rem;
          }

          .tr-pill--bay {
            font-size: 1.05rem;
          }

          .tr-swatch {
            width: 36px;
            height: 36px;
          }
        }
      `}</style>

      <div className="tr-root">
        <h2 className="tr-title">Translation</h2>

        <div className="tr-grid">
          {TRANSLATIONS.map((t, idx) => {
            const isActive = selectedTranslation === t.id;
            const rowClass = idx < 3 ? "tr-pill--row1" : "tr-pill--row2";
            return (
              <button
                key={t.id}
                type="button"
                className={`tr-pill ${rowClass} tr-pill--${t.id}${isActive ? " tr-pill--active" : ""}`}
                onClick={() => onTranslationSelect(isActive ? "en" : t.id)}
                title={t.lang}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {/* OmoideCam Footer Text Color Picker */}
        <div className="tr-color-section">
          <p className="tr-color-label">Text Color</p>
          <div className="tr-color-row" role="radiogroup" aria-label="Footer text color">
            {FOOTER_COLORS.map((c) => {
              const isActive =
                (footerColor || "#8198ed").toLowerCase() === c.hex.toLowerCase();
              return (
                <button
                  key={c.id}
                  type="button"
                  role="radio"
                  aria-checked={isActive}
                  aria-label={c.label}
                  title={c.label}
                  className={`tr-swatch${isActive ? " tr-swatch--active" : ""}`}
                  style={{ backgroundColor: c.hex }}
                  onClick={() => onFooterColorSelect?.(c.hex)}
                />
              );
            })}

            <label
              className={`tr-swatch-custom${!isPresetColor ? " tr-swatch-custom--active" : ""}`}
              title="Pick any custom text color"
            >
              <input
                type="color"
                value={footerColor || "#8198ed"}
                onChange={(e) => onFooterColorSelect?.(e.target.value)}
                className="tr-color-input"
                aria-label="Custom text color"
              />
              <span>Custom</span>
            </label>
          </div>
        </div>
      </div>
    </>
  );
}
