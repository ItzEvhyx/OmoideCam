// src/utils/filter_utils.js

/**
 * Initialize Face Detector using MediaPipe
 */
export async function initializeFaceDetector() {
  try {
    const { FilesetResolver, FaceDetector } = await import(
      "@mediapipe/tasks-vision"
    );

    const vision = await FilesetResolver.forVisionTasks(
      "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.32/wasm"
    );

    const detector = await FaceDetector.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath:
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.32/wasm/blaze_face_short_range.tflite",
        delegate: "CPU",
      },
      runningMode: "VIDEO",
      minDetectionConfidence: 0.5,
      minSuppressionThreshold: 0.3,
    });

    return detector;
  } catch (error) {
    console.error("Face detector initialization failed:", error);
    return null;
  }
}

/**
 * Detect faces in video frame
 */
export function detectFaces(video, faceDetector) {
  if (!faceDetector || !video) return [];

  try {
    const now = performance.now();
    const results = faceDetector.detectForVideo(video, now);
    return results.detections || [];
  } catch (error) {
    console.error("Face detection error:", error);
    return [];
  }
}

/**
 * Calculate filter positioning based on face landmarks
 */
export function calculateFilterPosition(
  detection,
  filterType,
  canvasWidth,
  canvasHeight
) {
  if (!detection || !detection.boundingBox) {
    return null;
  }

  const box = detection.boundingBox;
  const faceX = box.originX * canvasWidth;
  const faceY = box.originY * canvasHeight;
  const faceWidth = box.width * canvasWidth;
  const faceHeight = box.height * canvasHeight;

  const keypoints = detection.keypoints || [];

  let filterConfig = {
    x: faceX,
    y: faceY,
    width: faceWidth,
    height: faceHeight,
    rotation: 0,
    opacity: 1,
  };

  switch (filterType) {
    case "cowboy_hat":
    case "grad_cap":
    case "pirate_hat":
    case "bunny_ears_filter":
      filterConfig.y = faceY - faceHeight * 0.3;
      filterConfig.width = faceWidth * 1.2;
      filterConfig.height = faceHeight * 0.6;
      break;

    case "pixel_sunflower":
      filterConfig.x = faceX + faceWidth * 0.2;
      filterConfig.y = faceY - faceHeight * 0.4;
      filterConfig.width = faceWidth * 0.6;
      filterConfig.height = faceWidth * 0.6;
      break;

    case "cat_filter":
    case "dog_filter":
      filterConfig.width = faceWidth * 1.1;
      filterConfig.height = faceHeight * 1.1;
      filterConfig.x = faceX - faceWidth * 0.05;
      filterConfig.y = faceY - faceHeight * 0.05;
      break;

    case "left_eye":
      if (keypoints.length >= 5) {
        const leftEye = keypoints[1];
        if (leftEye) {
          filterConfig.x = leftEye.x * canvasWidth - faceWidth * 0.1;
          filterConfig.y = leftEye.y * canvasHeight - faceHeight * 0.1;
          filterConfig.width = faceWidth * 0.25;
          filterConfig.height = faceWidth * 0.25;
        }
      }
      break;

    case "right_eye":
      if (keypoints.length >= 4) {
        const rightEye = keypoints[0];
        if (rightEye) {
          filterConfig.x = rightEye.x * canvasWidth - faceWidth * 0.1;
          filterConfig.y = rightEye.y * canvasHeight - faceHeight * 0.1;
          filterConfig.width = faceWidth * 0.25;
          filterConfig.height = faceWidth * 0.25;
        }
      }
      break;

    default:
      break;
  }

  return filterConfig;
}

/**
 * Draw filter image on canvas
 */
export function drawFilterOnCanvas(
  canvas,
  filterImage,
  filterConfig,
  ctx = null
) {
  if (!canvas || !filterImage || !filterConfig) return;

  const context = ctx || canvas.getContext("2d");

  context.save();
  context.globalAlpha = filterConfig.opacity;
  context.translate(
    filterConfig.x + filterConfig.width / 2,
    filterConfig.y + filterConfig.height / 2
  );
  context.rotate((filterConfig.rotation * Math.PI) / 180);
  context.translate(
    -(filterConfig.x + filterConfig.width / 2),
    -(filterConfig.y + filterConfig.height / 2)
  );

  try {
    context.drawImage(
      filterImage,
      filterConfig.x,
      filterConfig.y,
      filterConfig.width,
      filterConfig.height
    );
  } catch (error) {
    console.error("Error drawing filter:", error);
  }

  context.restore();
}

/**
 * Preload filter images
 */
export function preloadFilters(filterNames) {
  const filterMap = {};

  return Promise.all(
    filterNames.map(
      (name) =>
        new Promise((resolve) => {
          const img = new Image();
          img.onload = () => {
            filterMap[name] = img;
            resolve();
          };
          img.onerror = () => {
            console.warn(`Failed to load filter: ${name}`);
            resolve();
          };
          img.src = `/assets/cosmetics/${name}.png`;
          img.crossOrigin = "anonymous";
        })
    )
  ).then(() => filterMap);
}

/**
 * Calculate eye-to-eye distance
 */
export function calculateEyeDistance(keypoints) {
  if (!keypoints || keypoints.length < 5) return null;

  const leftEye = keypoints[1];
  const rightEye = keypoints[0];

  if (!leftEye || !rightEye) return null;

  const dx = rightEye.x - leftEye.x;
  const dy = rightEye.y - leftEye.y;
  return Math.sqrt(dx * dx + dy * dy);
}

/**
 * Adjust filter size based on facial features
 */
export function adjustFilterScale(
  baseWidth,
  baseHeight,
  eyeDistance,
  referenceEyeDistance = 0.2
) {
  if (!eyeDistance || eyeDistance === 0) {
    return { width: baseWidth, height: baseHeight, scale: 1 };
  }

  const scale = eyeDistance / referenceEyeDistance;
  return {
    width: baseWidth * scale,
    height: baseHeight * scale,
    scale: scale,
  };
}

/**
 * Real-time filter rendering
 */
export async function renderFiltersRealtime(
  canvas,
  video,
  faceDetector,
  selectedFilter,
  filterImages,
  ctx = null
) {
  const context = ctx || canvas.getContext("2d");

  const detections = detectFaces(video, faceDetector);

  if (detections.length === 0) return;

  const detection = detections[0];
  const filterConfig = calculateFilterPosition(
    detection,
    selectedFilter,
    canvas.width,
    canvas.height
  );

  if (!filterConfig) return;

  const filterImage = filterImages[selectedFilter];
  if (!filterImage) return;

  if (selectedFilter === "left_eye" || selectedFilter === "right_eye") {
    const eyeDistance = calculateEyeDistance(detection.keypoints);
    if (eyeDistance) {
      const scaling = adjustFilterScale(
        filterConfig.width,
        filterConfig.height,
        eyeDistance
      );
      filterConfig.width = scaling.width;
      filterConfig.height = scaling.height;
    }
  }

  drawFilterOnCanvas(canvas, filterImage, filterConfig, context);
}

/**
 * Format gesture name for display
 */
export function formatGestureName(gestureName) {
  return gestureName
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

/**
 * Debounce function for gesture detection
 */
export function createGestureDebouncer(delayMs = 500) {
  let lastTime = 0;

  return (callback) => {
    const now = Date.now();
    if (now - lastTime > delayMs) {
      lastTime = now;
      callback();
    }
  };
}

export default {
  initializeFaceDetector,
  detectFaces,
  calculateFilterPosition,
  drawFilterOnCanvas,
  preloadFilters,
  calculateEyeDistance,
  adjustFilterScale,
  renderFiltersRealtime,
  formatGestureName,
  createGestureDebouncer,
};