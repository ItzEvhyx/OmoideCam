"use client";

const TRANSLATIONS = [
  { id: "en",      label: "OmoideCam",       lang: "English"  },
  { id: "zh",      label: "思忆相机",          lang: "Chinese"  },
  { id: "ko",      label: "오모이드캠",         lang: "Korean"   },
  { id: "ja",      label: "おもいでカメラ",      lang: "Japanese" },
  { id: "bay",     label: "ᜂᜋᜓᜁᜇᜒᜃ᜔ᜀᜋ᜔",   lang: "Baybayin" },
];

export default function TranslationComponent({ selectedTranslation, onTranslationSelect }) {
  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap');
        @import url('https://fonts.googleapis.com/css2?family=Noto+Sans+JP&family=Noto+Sans+KR&family=Noto+Sans+SC&display=swap');

        .tr-root {
          display: flex;
          flex-direction: column;
          width: 100%;
        }

        .tr-title {
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.9rem, 2.5vw, 1.6rem);
          color: #8198ed;
          margin: 0 0 clamp(10px, 1.5vw, 18px) 0;
          letter-spacing: 1px;
          text-shadow: 0 3px 0px #c4d0f8;
        }

        /* 2×2 grid with the 5th pill spanning or wrapping naturally */
        .tr-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: clamp(10px, 1.6vw, 18px);
          width: 100%;
          max-width: clamp(280px, 55vw, 560px);
        }

        .tr-pill {
          display: flex;
          align-items: center;
          justify-content: center;
          background: #b3c1ff;
          border: none;
          border-radius: 14px;
          padding: clamp(10px, 1.4vw, 16px) clamp(12px, 2vw, 22px);
          cursor: pointer;
          font-size: clamp(0.7rem, 1.8vw, 1.1rem);
          color: #ffffff;
          letter-spacing: 1px;
          text-align: center;
          line-height: 1.3;
          transition: background 0.12s, transform 0.12s cubic-bezier(0.34,1.56,0.64,1),
                      box-shadow 0.12s;
          box-shadow: 0 3px 0px #8198ed;
          /* Use appropriate font per language */
          font-family: 'Press Start 2P', 'Noto Sans JP', 'Noto Sans KR',
                       'Noto Sans SC', sans-serif;
          white-space: nowrap;
        }

        .tr-pill:hover {
          background: #9aaae0;
          transform: translateY(-2px);
          box-shadow: 0 5px 0px #7088bc;
        }

        .tr-pill:active {
          transform: translateY(1px);
          box-shadow: 0 1px 0px #7088bc;
        }

        .tr-pill--active {
          background: #8198ed;
          box-shadow: 0 3px 0px #5b6fbc,
                      0 0 0 3px rgba(129,152,237,0.28);
          transform: translateY(-1px);
        }

        .tr-pill--active:hover {
          background: #7088e0;
          box-shadow: 0 5px 0px #5b6fbc,
                      0 0 0 3px rgba(129,152,237,0.28);
        }

        /* Baybayin needs a larger size since the script is intricate */
        .tr-pill--bay {
          font-size: clamp(1rem, 2.2vw, 1.5rem);
          letter-spacing: 2px;
        }

        /* Mobile: single column */
        @media (max-width: 420px) {
          .tr-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      <div className="tr-root">
        <h2 className="tr-title">Translation</h2>

        <div className="tr-grid">
          {TRANSLATIONS.map((t) => {
            const isActive = selectedTranslation === t.id;
            return (
              <button
                key={t.id}
                className={`tr-pill tr-pill--${t.id}${isActive ? " tr-pill--active" : ""}`}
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