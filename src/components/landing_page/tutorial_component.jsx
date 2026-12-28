"use client";

const steps = [
  {
    number: "Step 1",
    title: "Choose your photo source",
    desc: "Before you begin, decide how you want to add photos to your strip. You can either take photos live using your camera or upload photos directly from your device.",
  },
  {
    number: "Step 2",
    title: "Pick a layout",
    desc: "Select how many photos your strip will have — choose between a 2, 3, or 4-panel layout depending on how many shots you want in your memory strip.",
  },
  {
    number: "Step 3",
    title: "Set up your shot",
    desc: "Before the camera starts, customize your shooting experience. Toggle Expression Detector on or off — when enabled, OmoideCam automatically detects your facial expression and applies a matching filter in real time. Then choose your preferred countdown duration so you have enough time to strike a pose.",
  },
  {
    number: "Step 4",
    title: "Strike a pose!",
    desc: "Press Space to start the countdown. Once it hits zero, smile! OmoideCam will automatically snap your photo. Repeat for each panel in your chosen layout.",
  },
  {
    number: "Step 5",
    title: "Confirm or retake",
    desc: "Once all your shots are taken, review your photos. Happy with how they turned out? Hit Confirm to move on to editing. Not feeling it? Hit Retake to go back and try again.",
  },
  {
    number: "Step 6",
    title: "Customize your strip",
    desc: "Now the fun part — make your strip yours! You can add a frame background color or pattern, apply filters like vintage, B&W, sepia, or neon across your strip, and decorate with stickers like hats, glasses, speech bubbles, and themed overlays.",
  },
  {
    number: "Step 7",
    title: "Choose your logo language",
    desc: "Pick how the OmoideCam logo appears on your strip. Choose between English, Korean (오모이데캠), Chinese (回忆相机), or Japanese (思い出カム) for that authentic purikura feel.",
  },
  {
    number: "Step 8",
    title: "Save your memory",
    desc: "Download your finished photo strip directly to your device or scan the QR code to save it instantly to your phone. Your memory is ready to keep and share!",
  },
];

export default function TutorialComponent() {
  return (
    <>
      <style>{`
        .tutorial-wrapper {
          position: relative;
          z-index: 2;
          width: 100%;
          display: flex;
          flex-direction: column;
          align-items: center;
          padding: 0 5vw 60px 5vw;
          box-sizing: border-box;
          gap: 20px;
        }

        .tutorial-title {
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(1rem, 2.5vw, 1.5rem);
          color: #4b6cc4;
          text-shadow: 0 3px 0 #c4d0f8;
          letter-spacing: 2px;
          text-align: center;
          margin: 0 0 8px 0;
        }

        .steps-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 16px;
          width: 100%;
          max-width: 1000px;
        }

        @media (max-width: 640px) {
          .steps-grid {
            grid-template-columns: 1fr;
          }
        }

        .step-card {
          background: #f5f7ff;
          border: 3px solid #8198ed;
          border-radius: 12px;
          padding: 20px 22px;
          display: flex;
          flex-direction: column;
          gap: 8px;
          box-shadow: 4px 4px 0px rgba(129, 152, 237, 0.3);
        }

        .step-number {
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.68rem, 1.1vw, 0.82rem);
          color: #5b75e0;
          letter-spacing: 1px;
          margin: 0;
        }

        .step-title {
          font-family: var(--font-geist-sans), system-ui, sans-serif;
          font-size: clamp(1.02rem, 1.4vw, 1.18rem);
          font-weight: 800;
          color: #344785;
          margin: 0;
          line-height: 1.35;
        }

        .step-desc {
          font-family: var(--font-geist-sans), system-ui, sans-serif;
          font-size: clamp(0.92rem, 1.1vw, 1rem);
          font-weight: 500;
          color: #475890;
          line-height: 1.6;
          margin: 0;
        }
      `}</style>

      <div className="tutorial-wrapper">
        <h2 className="tutorial-title">How to Use?</h2>

        <div className="steps-grid">
          {steps.map((step) => (
            <div className="step-card" key={step.number}>
              <p className="step-number">{step.number}</p>
              <p className="step-title">{step.title}</p>
              <p className="step-desc">{step.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}