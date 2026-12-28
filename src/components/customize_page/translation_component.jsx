"use client";

const TRANSLATIONS = [
  { id: "en",  label: "OmoideCam",       lang: "English"  },
  { id: "zh",  label: "思忆相机",          lang: "Chinese"  },
  { id: "ko",  label: "오모이드캠",         lang: "Korean"   },
  { id: "ja",  label: "おもいでカメラ",      lang: "Japanese" },
  { id: "bay", label: "ᜂᜋᜓᜁᜇᜒᜃ᜔ᜀᜋ᜔",   lang: "Baybayin" },
];

export default function TranslationComponent({ selectedTranslation, onTranslationSelect }) {
  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap');
        @import url('https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@700&family=Noto+Sans+KR:wght@700&family=Noto+Sans+SC:wght@700&display=swap');

        .tr-root {
          display: flex;
          flex-direction: column;
          width: 100%;
        }

        .tr-title {
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(1rem, 2.2vw, 1.5rem);
          color: #5b7fcb;
          margin: 0 0 14px 0;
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
      </div>
    </>
  );
}
