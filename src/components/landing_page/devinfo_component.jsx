"use client";

export default function DevInfoComponent() {
  return (
    <>
      <style>{`
        .devinfo-window {
          background: #cdd6f0;
          border-radius: 14px;
          border: 3px solid #8198ed;
          box-shadow: 5px 8px 0px rgba(100, 120, 190, 0.25);
          font-family: 'Press Start 2P', monospace;
          overflow: hidden;
          flex: 1;
          min-width: 0;
          align-self: flex-start;
        }

        .devinfo-titlebar {
          background: #8198ed;
          padding: 10px 14px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-bottom: 2.5px solid #8198ed;
        }

        .devinfo-titlebar-title {
          font-size: clamp(0.55rem, 1.8vw, 1.1rem);
          color: #ffffff;
          letter-spacing: 1px;
        }

        .devinfo-titlebar-buttons {
          display: flex;
          gap: 6px;
        }

        .devinfo-btn-win {
          width: clamp(26px, 3vw, 36px);
          height: clamp(26px, 3vw, 36px);
          background: #d4dcf7;
          border: 2px solid #9aaae0;
          color: #8198ed;
          font-size: clamp(0.4rem, 0.8vw, 0.6rem);
          cursor: default;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 4px;
          font-family: 'Press Start 2P', monospace;
          padding: 0;
          white-space: nowrap;
          flex-shrink: 0;
        }

        .devinfo-body {
          background: #EFEFFF;
          padding: 20px 22px 24px 22px;
          display: flex;
          flex-direction: column;
          gap: 12px;
          font-family: var(--font-geist-sans), system-ui, sans-serif;
        }

        .devinfo-text {
          font-size: clamp(0.92rem, 1.2vw, 1.02rem);
          font-weight: 500;
          color: #415287;
          line-height: 1.6;
          margin: 0;
        }

        .devinfo-label {
          font-size: clamp(0.88rem, 1.1vw, 0.98rem);
          font-weight: 700;
          color: #364b94;
          line-height: 1.5;
          margin: 0;
        }

        .devinfo-link {
          color: #4b67c7;
          font-weight: 600;
          text-decoration: underline;
          word-break: break-all;
        }

        .devinfo-link:hover {
          color: #2f48a8;
        }
      `}</style>

      <div className="devinfo-window">
        <div className="devinfo-titlebar">
          <span className="devinfo-titlebar-title">Developer Info</span>
          <div className="devinfo-titlebar-buttons">
            <button className="devinfo-btn-win">-</button>
            <button className="devinfo-btn-win">[ ]</button>
            <button className="devinfo-btn-win">x</button>
          </div>
        </div>
        <div className="devinfo-body">
          <p className="devinfo-text">
            Greetings! My name is Yhvhan Suba, a BSIT Student from National University Manila specializing in developing Mobile and Web applications.
          </p>
          <p className="devinfo-text">
            Feel free to connect with me through my Socials!
          </p>
          <p className="devinfo-label">
            Facebook:<br />
            <a className="devinfo-link" href="https://www.facebook.com/Yvhyy.suba.75" target="_blank" rel="noopener noreferrer">
              https://www.facebook.com/Yvhyy.suba.75
            </a>
          </p>
          <p className="devinfo-label">
            GitHub:<br />
            <a className="devinfo-link" href="https://github.com/" target="_blank" rel="noopener noreferrer">
              https://github.com/
            </a>
          </p>
          <p className="devinfo-label">
            LinkedIn:<br />
            <a className="devinfo-link" href="https://www.linkedin.com/in/yhvhan-suba-4b985339b/" target="_blank" rel="noopener noreferrer">
              https://www.linkedin.com/in/yhvhan-suba-4b985339b/
            </a>
          </p>
          <p className="devinfo-label">
            Instagram:<br />
            <a className="devinfo-link" href="https://www.instagram.com/_vhxn_/" target="_blank" rel="noopener noreferrer">
              https://www.instagram.com/_vhxn_/
            </a>
          </p>
          <p className="devinfo-label">
            Gmail: subayhvhan@gmail.com
          </p>
        </div>
      </div>
    </>
  );
}