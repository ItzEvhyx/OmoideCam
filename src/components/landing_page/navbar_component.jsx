"use client";

export default function NavBar({ active, onChange }) {
  const tabs = ["Home", "How to use", "About"];

  return (
    <>
      <style>{`
        .navbar-outer {
          position: relative;
          z-index: 10;
          width: 100%;
          display: flex;
          justify-content: center;
          padding: 0 5vw 32px 5vw;
          box-sizing: border-box;
        }

        .navbar {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0;
          background: #eef2ff;
          border: 3px solid #8198ed;
          border-radius: 0;
          padding: 14px 32px;
          position: relative;

          /* pixel-art notched corners via clip-path */
          clip-path: polygon(
            8px 0%, calc(100% - 8px) 0%,
            100% 8px, 100% calc(100% - 8px),
            calc(100% - 8px) 100%, 8px 100%,
            0% calc(100% - 8px), 0% 8px
          );

          /* double-border effect */
          box-shadow:
            0 0 0 3px #8198ed,
            inset 0 0 0 3px #c8d0f5;
        }

        .nav-tab {
          background: none;
          border: none;
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.5rem, 1.4vw, 0.85rem);
          color: #8198ed;
          cursor: pointer;
          padding: 8px 28px;
          letter-spacing: 1px;
          position: relative;
          transition: color 0.15s;
        }

        .nav-tab:hover {
          color: #5b7fcb;
        }

        .nav-tab.active {
          color: #5b7fcb;
        }

        /* separator dots between tabs */
        .nav-tab:not(:last-child)::after {
          content: '';
          position: absolute;
          right: 0;
          top: 50%;
          transform: translateY(-50%);
          width: 4px;
          height: 4px;
          background: #b3c1f5;
          border-radius: 0;
        }

        @media (max-width: 480px) {
          .nav-tab {
            padding: 6px 12px;
            font-size: 0.45rem;
          }
        }
      `}</style>

      <div className="navbar-outer">
        <nav className="navbar">
          {tabs.map((tab) => (
            <button
              key={tab}
              className={`nav-tab${active === tab ? " active" : ""}`}
              onClick={() => onChange(tab)}
            >
              {tab}
            </button>
          ))}
        </nav>
      </div>
    </>
  );
}