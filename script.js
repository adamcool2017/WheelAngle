
const video = document.getElementById("video");
const canvas = document.getElementById("viewCanvas");
const ctx = canvas.getContext("2d");
const placeholder = document.getElementById("placeholder");

const startBtn = document.getElementById("startBtn");
const stopBtn = document.getElementById("stopBtn");
const calibrateBtn = document.getElementById("calibrateBtn");
const resetBtn = document.getElementById("resetBtn");
const zoomSlider = document.getElementById("zoom");
const areaSlider = document.getElementById("minArea");
const zoomValue = document.getElementById("zoomValue");
const areaValue = document.getElementById("areaValue");
const statusElement = document.getElementById("detectionStatus");
const centreValue = document.getElementById("centreValue");
const angleValue = document.getElementById("angleValue");
const angleInfo = document.getElementById("angleInfo");
const coordinates = document.getElementById("coordinates");
const fpsValue = document.getElementById("fpsValue");
const cameraBadge = document.getElementById("cameraBadge");
const calibrationHint = document.getElementById("calibrationHint");

let stream = null;
let running = false;
let animationId = null;
let cvReady = false;

let wheelCenter = null;
let markerPosition = null;
let previousMarker = null;

// ROTATION TRACKING
let previousTrackingAngle = null;
let accumulatedDegrees = 0;
let trackingActive = false;

let currentAngle = null;

let cvSource, hsv, mask1, mask2, mask, labels, stats, centroids, kernel;

let workCanvas = document.createElement("canvas");
let workContext = workCanvas.getContext("2d");

let lastFrameTime = 0;
let fps = 0;
let lastFpsUpdate = 0;
let frameCount = 0;

const SOURCE_WIDTH = 640;
const SOURCE_HEIGHT = 480;
const DISPLAY_WIDTH = 800;
const DISPLAY_HEIGHT = 600;


// WAIT FOR OPENCV
async function waitForOpenCV() {
  while (!window.cv || !window.cv.Mat) {
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  cvReady = true;
  initialiseOpenCV();
}


function initialiseOpenCV() {
  cvSource = new cv.Mat(
    SOURCE_HEIGHT,
    SOURCE_WIDTH,
    cv.CV_8UC4
  );

  hsv = new cv.Mat();
  mask1 = new cv.Mat();
  mask2 = new cv.Mat();
  mask = new cv.Mat();
  labels = new cv.Mat();
  stats = new cv.Mat();
  centroids = new cv.Mat();

  kernel = cv.Mat.ones(3, 3, cv.CV_8U);

  workCanvas.width = SOURCE_WIDTH;
  workCanvas.height = SOURCE_HEIGHT;
}


// RESET ROTATION COUNTER
function resetRotationCounter() {
  previousTrackingAngle = null;
  accumulatedDegrees = 0;
  trackingActive = false;

  updateRotationDisplay();
}


// UPDATE ROTATION DISPLAY
function updateRotationDisplay() {
  const rotations = accumulatedDegrees / 360;

  angleValue.textContent =
    `${rotations.toFixed(2)} rotations`;

  if (!wheelCenter) {
    angleInfo.textContent = "Calibrate wheel centre";
    return;
  }

  if (!trackingActive) {
    angleInfo.textContent = "Waiting for marker movement";
    return;
  }

  const direction =
    accumulatedDegrees > 0
      ? "Counterclockwise"
      : accumulatedDegrees < 0
        ? "Clockwise"
        : "Not moving";

  const completeRotations =
    Math.floor(Math.abs(accumulatedDegrees) / 360);

  angleInfo.textContent =
    `${completeRotations} complete rotations · ${direction}`;
}


// CAMERA START
async function startCamera() {
  if (running) return;

  startBtn.disabled = true;
  startBtn.textContent = "STARTING...";

  try {
    await waitForOpenCV();

    stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: "environment" },
        width: { ideal: SOURCE_WIDTH },
        height: { ideal: SOURCE_HEIGHT }
      },
      audio: false
    });

    video.srcObject = stream;
    await video.play();

    running = true;

    previousMarker = null;
    markerPosition = null;

    resetRotationCounter();

    lastFrameTime = 0;
    fps = 0;
    frameCount = 0;
    lastFpsUpdate = 0;

    placeholder.style.display = "none";
    canvas.style.display = "block";

    startBtn.textContent = "CAMERA RUNNING";
    stopBtn.disabled = false;

    cameraBadge.textContent = "CAMERA ONLINE";
    cameraBadge.className = "badge online";

    animationId = requestAnimationFrame(updateCamera);

  } catch (error) {
    console.error(error);

    startBtn.disabled = false;
    startBtn.textContent = "START CAMERA";

    alert(
      "Could not start the camera. Please allow camera permission and try again."
    );
  }
}


// CAMERA STOP
function stopCamera() {
  running = false;

  if (animationId) {
    cancelAnimationFrame(animationId);
    animationId = null;
  }

  if (stream) {
    stream.getTracks().forEach(track => track.stop());
    stream = null;
  }

  video.srcObject = null;

  canvas.style.display = "none";
  placeholder.style.display = "flex";

  startBtn.disabled = false;
  startBtn.textContent = "START CAMERA";

  stopBtn.disabled = true;

  cameraBadge.textContent = "CAMERA OFFLINE";
  cameraBadge.className = "badge offline";

  setDetectionStatus(false);

  coordinates.textContent = "X: ---   Y: ---";
  fpsValue.textContent = "0.0 FPS";

  previousMarker = null;
  markerPosition = null;
  trackingActive = false;
  previousTrackingAngle = null;

  // Keep the rotation total visible after stopping.
  updateRotationDisplay();
}


// DETECT RED MARKER
function detectRed(frame) {
  cv.cvtColor(frame, hsv, cv.COLOR_RGBA2RGB);
  cv.cvtColor(hsv, hsv, cv.COLOR_RGB2HSV);

  const lowerRed1 = new cv.Mat(
    hsv.rows,
    hsv.cols,
    hsv.type(),
    [0, 100, 55, 0]
  );

  const upperRed1 = new cv.Mat(
    hsv.rows,
    hsv.cols,
    hsv.type(),
    [12, 255, 255, 255]
  );

  const lowerRed2 = new cv.Mat(
    hsv.rows,
    hsv.cols,
    hsv.type(),
    [168, 100, 55, 0]
  );

  const upperRed2 = new cv.Mat(
    hsv.rows,
    hsv.cols,
    hsv.type(),
    [180, 255, 255, 255]
  );

  cv.inRange(hsv, lowerRed1, upperRed1, mask1);
  cv.inRange(hsv, lowerRed2, upperRed2, mask2);

  cv.bitwise_or(mask1, mask2, mask);

  lowerRed1.delete();
  upperRed1.delete();
  lowerRed2.delete();
  upperRed2.delete();

  cv.morphologyEx(mask, mask, cv.MORPH_OPEN, kernel);
  cv.morphologyEx(mask, mask, cv.MORPH_CLOSE, kernel);

  const count = cv.connectedComponentsWithStats(
    mask,
    labels,
    stats,
    centroids,
    8,
    cv.CV_32S
  );

  let bestMarker = null;
  let bestScore = -Infinity;

  const minArea = Number(areaSlider.value);
  const maxArea = SOURCE_WIDTH * SOURCE_HEIGHT * 0.15;

  for (let i = 1; i < count; i++) {
    const x = stats.intAt(i, cv.CC_STAT_LEFT);
    const y = stats.intAt(i, cv.CC_STAT_TOP);
    const w = stats.intAt(i, cv.CC_STAT_WIDTH);
    const h = stats.intAt(i, cv.CC_STAT_HEIGHT);
    const area = stats.intAt(i, cv.CC_STAT_AREA);

    if (area < minArea || area > maxArea) continue;
    if (w < 3 || h < 3) continue;

    const fillRatio = area / (w * h);

    if (fillRatio < 0.20) continue;

    const mx = Math.round(centroids.doubleAt(i, 0));
    const my = Math.round(centroids.doubleAt(i, 1));

    let score = area * fillRatio;

    if (previousMarker) {
      const distance = Math.hypot(
        mx - previousMarker.x,
        my - previousMarker.y
      );

      score -= distance * 2;
    }

    if (score > bestScore) {
      bestScore = score;
      bestMarker = { x: mx, y: my };
    }
  }

  return bestMarker;
}


// CALCULATE MARKER ANGLE
function calculateAngle(marker) {
  if (!wheelCenter || !marker) return null;

  const dx = marker.x - wheelCenter.x;
  const dy = marker.y - wheelCenter.y;

  let angle = Math.atan2(dy, dx) * (180 / Math.PI);

  if (angle < 0) angle += 360;

  return angle;
}


// ACCUMULATE ROTATION
function trackRotation(angle) {
  if (angle === null) return;

  // First detection establishes the starting position.
  if (!trackingActive || previousTrackingAngle === null) {
    previousTrackingAngle = angle;
    trackingActive = true;

    updateRotationDisplay();
    return;
  }

  // Calculate the difference between consecutive angles.
  let difference = angle - previousTrackingAngle;

  // Correct for crossing the 0° / 360° boundary.
  if (difference > 180) {
    difference -= 360;
  } else if (difference < -180) {
    difference += 360;
  }

  // Accumulate signed angular movement.
  accumulatedDegrees += difference;

  previousTrackingAngle = angle;

  updateRotationDisplay();
}


// DRAW CAMERA IMAGE AND OVERLAYS
function drawView(marker) {
  ctx.clearRect(0, 0, DISPLAY_WIDTH, DISPLAY_HEIGHT);

  ctx.drawImage(
    workCanvas,
    0, 0, SOURCE_WIDTH, SOURCE_HEIGHT,
    0, 0, DISPLAY_WIDTH, DISPLAY_HEIGHT
  );

  const scaleX = DISPLAY_WIDTH / SOURCE_WIDTH;
  const scaleY = DISPLAY_HEIGHT / SOURCE_HEIGHT;

  if (wheelCenter) {
    const cx = wheelCenter.x * scaleX;
    const cy = wheelCenter.y * scaleY;

    ctx.beginPath();
    ctx.arc(cx, cy, 13, 0, Math.PI * 2);
    ctx.fillStyle = "#d946ef";
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, cy, 19, 0, Math.PI * 2);
    ctx.strokeStyle = "white";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#d946ef";
    ctx.font = "bold 14px Arial";
    ctx.fillText("WHEEL CENTRE", cx + 22, cy - 15);

    if (marker) {
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(marker.x * scaleX, marker.y * scaleY);
      ctx.strokeStyle = "#39b6ff";
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }

  if (marker) {
    const mx = marker.x * scaleX;
    const my = marker.y * scaleY;

    ctx.beginPath();
    ctx.arc(mx, my, 9, 0, Math.PI * 2);
    ctx.fillStyle = "#ff3030";
    ctx.fill();

    ctx.beginPath();
    ctx.arc(mx, my, 14, 0, Math.PI * 2);
    ctx.strokeStyle = "white";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}


// MAIN CAMERA PROCESSING LOOP
function updateCamera(timestamp) {
  if (!running || !cvReady) return;

  if (video.readyState >= 2) {
    workContext.drawImage(
      video,
      0,
      0,
      SOURCE_WIDTH,
      SOURCE_HEIGHT
    );

    cvSource = cv.imread(workCanvas);

    const marker = detectRed(cvSource);

    markerPosition = marker;

    if (marker) {
      previousMarker = marker;

      setDetectionStatus(true);

      coordinates.textContent =
        `X: ${marker.x}   Y: ${marker.y}`;

      const angle = calculateAngle(marker);

      if (angle !== null) {
        currentAngle = angle;

        trackRotation(angle);
      } else {
        trackingActive = false;
        previousTrackingAngle = null;

        angleInfo.textContent = "Calibrate wheel centre";
      }

    } else {
      setDetectionStatus(false);

      coordinates.textContent = "X: ---   Y: ---";

      // Do not count movement while the marker is missing.
      // Reacquisition establishes a new tracking baseline.
      trackingActive = false;
      previousTrackingAngle = null;

      if (!wheelCenter) {
        angleValue.textContent = "0.00 rotations";
        angleInfo.textContent = "Waiting for calibration";
      } else {
        angleInfo.textContent = "Waiting for marker";
      }
    }

    drawView(marker);
    updateFPS(timestamp);

    cvSource.delete();
  }

  animationId = requestAnimationFrame(updateCamera);
}


// DETECTION STATUS
function setDetectionStatus(detected) {
  if (detected) {
    statusElement.className = "status success";

    statusElement.innerHTML =
      '<span class="status-dot"></span> MARKER DETECTED';

  } else {
    statusElement.className = "status danger";

    statusElement.innerHTML =
      '<span class="status-dot"></span> NO MARKER';
  }
}


// FPS CALCULATION
function updateFPS(timestamp) {
  frameCount++;

  if (timestamp - lastFpsUpdate >= 1000) {
    fps = frameCount * 1000 / (timestamp - lastFpsUpdate);

    fpsValue.textContent = `${fps.toFixed(1)} FPS`;

    frameCount = 0;
    lastFpsUpdate = timestamp;
  }
}


// SELECT WHEEL CENTRE BY CLICKING THE IMAGE
canvas.addEventListener("click", event => {
  if (!running || !calibrateBtn.classList.contains("calibrating")) {
    return;
  }

  const rect = canvas.getBoundingClientRect();

  const displayX =
    (event.clientX - rect.left) / rect.width * DISPLAY_WIDTH;

  const displayY =
    (event.clientY - rect.top) / rect.height * DISPLAY_HEIGHT;

  if (
    displayX < 0 || displayX > DISPLAY_WIDTH ||
    displayY < 0 || displayY > DISPLAY_HEIGHT
  ) return;

  wheelCenter = {
    x: displayX * SOURCE_WIDTH / DISPLAY_WIDTH,
    y: displayY * SOURCE_HEIGHT / DISPLAY_HEIGHT
  };

  calibrateBtn.classList.remove("calibrating");
  calibrateBtn.textContent = "SELECT WHEEL CENTRE";

  centreValue.textContent =
    `${Math.round(wheelCenter.x)}, ${Math.round(wheelCenter.y)}`;

  centreValue.style.color = "var(--green)";

  calibrationHint.textContent = "Wheel centre calibrated.";

  // Start a fresh rotation measurement from the current position.
  resetRotationCounter();

  if (markerPosition) {
    const angle = calculateAngle(markerPosition);

    if (angle !== null) {
      previousTrackingAngle = angle;
      trackingActive = true;
    }
  }

  updateRotationDisplay();
});


// CALIBRATION BUTTON
calibrateBtn.addEventListener("click", () => {
  if (!running) {
    calibrationHint.textContent = "Start the camera first.";
    return;
  }

  calibrateBtn.classList.add("calibrating");
  calibrateBtn.textContent = "CLICK THE WHEEL CENTRE";

  calibrationHint.textContent =
    "Click the centre of the wheel in the camera image.";
});


// RESET CALIBRATION AND ROTATION COUNT
resetBtn.addEventListener("click", () => {
  wheelCenter = null;
  currentAngle = null;

  resetRotationCounter();

  centreValue.textContent = "NOT CALIBRATED";
  centreValue.style.color = "var(--blue)";

  angleValue.textContent = "0.00 rotations";
  angleInfo.textContent = "Waiting for calibration";

  calibrationHint.textContent =
    "Select the centre by clicking on the camera image.";

  calibrateBtn.classList.remove("calibrating");
  calibrateBtn.textContent = "SELECT WHEEL CENTRE";
});


// ZOOM
zoomSlider.addEventListener("input", () => {
  const zoom = Number(zoomSlider.value);

  zoomValue.textContent = `${zoom.toFixed(1)}×`;

  canvas.style.transform = `scale(${zoom})`;
});


// MINIMUM DETECTION AREA
areaSlider.addEventListener("input", () => {
  areaValue.textContent = `${areaSlider.value} px`;
});


// BUTTON EVENTS
startBtn.addEventListener("click", startCamera);
stopBtn.addEventListener("click", stopCamera);


// CLEAN UP CAMERA WHEN LEAVING PAGE
window.addEventListener("pagehide", stopCamera);
