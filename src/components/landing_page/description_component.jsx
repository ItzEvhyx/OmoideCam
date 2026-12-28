"use client";

export default function DescriptionComponent() {
  return (
    <>
      <style>{`
        .desc-window {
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

        .desc-titlebar {
          background: #8198ed;
          padding: 10px 14px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-bottom: 2.5px solid #8198ed;
        }

        .desc-titlebar-title {
          font-size: clamp(0.55rem, 1.8vw, 1.1rem);
          color: #ffffff;
          letter-spacing: 1px;
        }

        .desc-titlebar-buttons {
          display: flex;
          gap: 6px;
        }

        .desc-btn-win {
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

        .desc-body {
          background: #EFEFFF;
          padding: 20px 22px 24px 22px;
          display: flex;
          flex-direction: column;
          gap: 14px;
          font-family: var(--font-geist-sans), system-ui, sans-serif;
        }

        .desc-headline {
          font-size: clamp(1rem, 1.5vw, 1.18rem);
          font-weight: 800;
          color: #364b94;
          line-height: 1.5;
          text-align: center;
          margin: 0;
        }

        .desc-text {
          font-size: clamp(0.92rem, 1.2vw, 1.02rem);
          font-weight: 500;
          color: #415287;
          line-height: 1.65;
          text-align: center;
          margin: 0;
        }

        .desc-footer {
          font-size: clamp(0.88rem, 1.1vw, 0.96rem);
          font-weight: 700;
          color: #4e63a8;
          line-height: 1.5;
          text-align: center;
          margin: 0;
          padding-top: 4px;
        }
      `}</style>

      <div className="desc-window">
        <div className="desc-titlebar">
          <span className="desc-titlebar-title">Description</span>
          <div className="desc-titlebar-buttons">
            <button className="desc-btn-win">-</button>
            <button className="desc-btn-win">[ ]</button>
            <button className="desc-btn-win">x</button>
          </div>
        </div>
        <div className="desc-body">
          <p className="desc-headline">
            OmoideCam — capture the moment, keep the memory.
          </p>
          <p className="desc-text">
            OmoideCam is a free, browser-based photobooth web app that lets you create beautiful photo strips with friends, solo, or anywhere you have a camera. Inspired by the charm of Japanese purikura booths, OmoideCam brings that fun and creative experience straight to your browser — no app download, no sign-up needed.
          </p>
          <p className="desc-text">
            Snap photos or upload your own, choose your layout, dress up your strip with filters, stickers, and frames, and walk away with a personalized memory you can save instantly. With smart expression detection, countdown timers, and multilingual logo options, every photo strip feels uniquely yours.
          </p>
          <p className="desc-footer">
            Omoide (思い出) means &quot;memory&quot; in Japanese.
          </p>
        </div>
      </div>
    </>
  );
}