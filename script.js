
"use strict";

// ==========================================
// WHEELANGLE
// Computer Vision Wheel Rotation Tracker
// Made by Adam Sayed Ali
// ==========================================


// 1. HTML ELEMENTS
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


// 2. APPLICATION VARIABLES
let stream = null;
let running = false;
let animationId = null;
let cvReady = false;
let cvInitialising = false;

let wheelCenter = null;
let markerPosition = null;
let previousMarker = null;

// Rotation tracking variables
let previousTrackingAngle = null;
let accumulatedDegrees = 0;
let trackingActive = false;

let currentAngle = null;

// OpenCV variables
let hsv;
let mask1;
let mask2;
let mask;
let labels;
let stats;
let centroids;
let kernel;

const workCanvas = document.createElement("canvas");
const workContext = workCanvas.getContext("2d");

let lastFpsUpdate = 0;
let frameCount = 0;
let fps = 0;

const SOURCE_WIDTH = 640;
const SOURCE_HEIGHT = 480;

const DISPLAY_WIDTH = 800;
const DISPLAY_HEIGHT = 600;


// 3. INITIALISE OPENCV
async function waitForOpenCV() {

    if (cvReady) return;

    if (cvInitialising) {
        while (!cvReady) {
            await new Promise(resolve => setTimeout(resolve, 100));
        }
        return;
    }

    cvInitialising = true;

    try {
        let attempts = 0;

        while (
            (!window.cv || !window.cv.Mat) &&
            attempts < 300
        ) {
            await new Promise(resolve => setTimeout(resolve, 100));
            attempts++;
        }

        if (!window.cv || !window.cv.Mat) {
            throw new Error("OpenCV.js failed to load.");
        }

        initialiseOpenCV();
        cvReady = true;

    } finally {
        cvInitialising = false;
    }
}


function initialiseOpenCV() {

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


// 4. ROTATION COUNTER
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

    const completeRotations =
        Math.floor(Math.abs(accumulatedDegrees) / 360);

    let direction = "No movement";

    if (accumulatedDegrees > 0.01) {
        direction = "Clockwise";
    } else if (accumulatedDegrees < -0.01) {
        direction = "Counterclockwise";
    }

    angleInfo.textContent =
        `${completeRotations} complete rotations · ${direction}`;
}


function resetRotationCounter() {

    accumulatedDegrees = 0;

    previousTrackingAngle = null;

    trackingActive = false;

    updateRotationDisplay();
}


// 5. CAMERA START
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

        // Establish a fresh tracking baseline.
        // Do not erase the existing rotation total.
        previousTrackingAngle = null;
        trackingActive = false;

        frameCount = 0;
        fps = 0;
        lastFpsUpdate = 0;

        placeholder.style.display = "none";
        canvas.style.display = "block";

        startBtn.textContent = "CAMERA RUNNING";

        stopBtn.disabled = false;

        cameraBadge.textContent = "CAMERA ONLINE";
        cameraBadge.className = "badge online";

        updateRotationDisplay();

        animationId = requestAnimationFrame(updateCamera);

    } catch (error) {

        console.error("WheelAngle camera error:", error);

        if (stream) {
            stream.getTracks().forEach(track => track.stop());
            stream = null;
        }

        startBtn.disabled = false;
        startBtn.textContent = "START CAMERA";

        alert(
            "Could not start the camera. Please allow camera permission and try again."
        );
    }
}


// 6. CAMERA STOP
function stopCamera() {

    running = false;

    if (animationId !== null) {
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

    // Keep the accumulated rotation total.
    // A new baseline will be established on restart.
    previousTrackingAngle = null;
    trackingActive = false;

    updateRotationDisplay();
}


// 7. RED MARKER DETECTION
function detectRed(frame) {

    cv.cvtColor(frame, hsv, cv.COLOR_RGBA2RGB);

    cv.cvtColor(hsv, hsv, cv.COLOR_RGB2HSV);

    // Red colour range 1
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

    // Red colour range 2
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

    // Remove small noise.
    cv.morphologyEx(
        mask,
        mask,
        cv.MORPH_OPEN,
        kernel
    );

    cv.morphologyEx(
        mask,
        mask,
        cv.MORPH_CLOSE,
        kernel
    );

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

    const maxArea =
        SOURCE_WIDTH * SOURCE_HEIGHT * 0.15;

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

            bestMarker = {
                x: mx,
                y: my
            };
        }
    }

    return bestMarker;
}


// 8. CALCULATE ANGULAR POSITION
function calculateAngle(marker) {

    if (!wheelCenter || !marker) return null;

    const dx = marker.x - wheelCenter.x;
    const dy = marker.y - wheelCenter.y;

    let angle =
        Math.atan2(dy, dx) * (180 / Math.PI);

    if (angle < 0) {
        angle += 360;
    }

    return angle;
}


// 9. ACCUMULATE ROTATIONS
function trackRotation(angle) {

    if (angle === null) return;

    // First detection establishes the starting position.
    if (
        !trackingActive ||
        previousTrackingAngle === null
    ) {

        previousTrackingAngle = angle;
        trackingActive = true;

        updateRotationDisplay();

        return;
    }

    // Difference between the latest and previous angle.
    let difference =
        angle - previousTrackingAngle;

    // Handle the 360° to 0° transition.
    if (difference > 180) {

        difference -= 360;

    } else if (difference < -180) {

        difference += 360;
    }

    // Add the movement to the accumulated total.
    accumulatedDegrees += difference;

    previousTrackingAngle = angle;

    updateRotationDisplay();
}


// 10. DRAW CAMERA VIEW
function drawView(marker) {

    ctx.clearRect(
        0,
        0,
        DISPLAY_WIDTH,
        DISPLAY_HEIGHT
    );

    ctx.drawImage(
        workCanvas,
        0,
        0,
        SOURCE_WIDTH,
        SOURCE_HEIGHT,
        0,
        0,
        DISPLAY_WIDTH,
        DISPLAY_HEIGHT
    );

    const scaleX =
        DISPLAY_WIDTH / SOURCE_WIDTH;

    const scaleY =
        DISPLAY_HEIGHT / SOURCE_HEIGHT;

    // Draw calibrated wheel centre.
    if (wheelCenter) {

        const cx = wheelCenter.x * scaleX;
        const cy = wheelCenter.y * scaleY;

        ctx.beginPath();

        ctx.arc(
            cx,
            cy,
            13,
            0,
            Math.PI * 2
        );

        ctx.fillStyle = "#d946ef";
        ctx.fill();

        ctx.beginPath();

        ctx.arc(
            cx,
            cy,
            19,
            0,
            Math.PI * 2
        );

        ctx.strokeStyle = "white";
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = "#d946ef";
        ctx.font = "bold 14px Arial";

        ctx.fillText(
            "WHEEL CENTRE",
            cx + 22,
            cy - 15
        );

        // Draw radius line.
        if (marker) {

            ctx.beginPath();

            ctx.moveTo(cx, cy);

            ctx.lineTo(
                marker.x * scaleX,
                marker.y * scaleY
            );

            ctx.strokeStyle = "#39b6ff";
            ctx.lineWidth = 3;

            ctx.stroke();
        }
    }

    // Draw detected marker.
    if (marker) {

        const mx = marker.x * scaleX;
        const my = marker.y * scaleY;

        ctx.beginPath();

        ctx.arc(
            mx,
            my,
            9,
            0,
            Math.PI * 2
        );

        ctx.fillStyle = "#ff3030";
        ctx.fill();

        ctx.beginPath();

        ctx.arc(
            mx,
            my,
            14,
            0,
            Math.PI * 2
        );

        ctx.strokeStyle = "white";
        ctx.lineWidth = 2;

        ctx.stroke();
    }
}


// 11. MAIN CAMERA PROCESSING LOOP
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

        const frame = cv.imread(workCanvas);

        try {

            const marker = detectRed(frame);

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

                    previousTrackingAngle = null;
                    trackingActive = false;

                    angleInfo.textContent =
                        "Calibrate wheel centre";
                }

            } else {

                setDetectionStatus(false);

                coordinates.textContent =
                    "X: ---   Y: ---";

                // Pause tracking while the marker is missing.
                // Do not count the unknown movement.
                previousTrackingAngle = null;
                trackingActive = false;

                if (!wheelCenter) {

                    angleInfo.textContent =
                        "Waiting for calibration";

                } else {

                    angleInfo.textContent =
                        "Waiting for marker";
                }
            }

            drawView(marker);

            updateFPS(timestamp);

        } finally {

            frame.delete();
        }
    }

    animationId = requestAnimationFrame(updateCamera);
}


// 12. DETECTION STATUS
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


// 13. FPS CALCULATION
function updateFPS(timestamp) {

    if (lastFpsUpdate === 0) {
        lastFpsUpdate = timestamp;
    }

    frameCount++;

    if (timestamp - lastFpsUpdate >= 1000) {

        fps =
            frameCount * 1000 /
            (timestamp - lastFpsUpdate);

        fpsValue.textContent =
            `${fps.toFixed(1)} FPS`;

        frameCount = 0;
        lastFpsUpdate = timestamp;
    }
}


// 14. WHEEL CENTRE CALIBRATION
canvas.addEventListener("click", event => {

    if (
        !running ||
        !calibrateBtn.classList.contains("calibrating")
    ) {
        return;
    }

    const rect = canvas.getBoundingClientRect();

    const displayX =
        (event.clientX - rect.left) /
        rect.width *
        DISPLAY_WIDTH;

    const displayY =
        (event.clientY - rect.top) /
        rect.height *
        DISPLAY_HEIGHT;

    if (
        displayX < 0 ||
        displayX > DISPLAY_WIDTH ||
        displayY < 0 ||
        displayY > DISPLAY_HEIGHT
    ) {
        return;
    }

    wheelCenter = {

        x: displayX *
            SOURCE_WIDTH /
            DISPLAY_WIDTH,

        y: displayY *
            SOURCE_HEIGHT /
            DISPLAY_HEIGHT
    };

    calibrateBtn.classList.remove("calibrating");

    calibrateBtn.textContent =
        "SELECT WHEEL CENTRE";

    centreValue.textContent =
        `${Math.round(wheelCenter.x)}, ${Math.round(wheelCenter.y)}`;

    centreValue.style.color = "var(--green)";

    calibrationHint.textContent =
        "Wheel centre calibrated.";

    // Start a new measurement from zero.
    resetRotationCounter();

    // Establish a baseline from the current marker.
    if (markerPosition) {

        const angle = calculateAngle(markerPosition);

        if (angle !== null) {

            previousTrackingAngle = angle;
            trackingActive = true;
        }
    }

    updateRotationDisplay();
});


// 15. CALIBRATION BUTTON
calibrateBtn.addEventListener("click", () => {

    if (!running) {

        calibrationHint.textContent =
            "Start the camera first.";

        return;
    }

    calibrateBtn.classList.add("calibrating");

    calibrateBtn.textContent =
        "CLICK THE WHEEL CENTRE";

    calibrationHint.textContent =
        "Click the centre of the wheel in the camera image.";
});


// 16. RESET CALIBRATION AND ROTATIONS
resetBtn.addEventListener("click", () => {

    wheelCenter = null;
    currentAngle = null;

    markerPosition = null;

    resetRotationCounter();

    centreValue.textContent =
        "NOT CALIBRATED";

    centreValue.style.color = "var(--blue)";

    angleValue.textContent =
        "0.00 rotations";

    angleInfo.textContent =
        "Waiting for calibration";

    calibrationHint.textContent =
        "Select the centre by clicking on the camera image.";

    calibrateBtn.classList.remove("calibrating");

    calibrateBtn.textContent =
        "SELECT WHEEL CENTRE";
});


// 17. CAMERA ZOOM
zoomSlider.addEventListener("input", () => {

    const zoom = Number(zoomSlider.value);

    zoomValue.textContent =
        `${zoom.toFixed(1)}×`;

    canvas.style.transform =
        `scale(${zoom})`;
});


// 18. MINIMUM DETECTION AREA
areaSlider.addEventListener("input", () => {

    areaValue.textContent =
        `${areaSlider.value} px`;
});


// 19. BUTTON EVENTS
startBtn.addEventListener("click", startCamera);

stopBtn.addEventListener("click", stopCamera);


// 20. CLEAN UP WHEN LEAVING PAGE
window.addEventListener("pagehide", stopCamera);


// INITIAL DISPLAY
updateRotationDisplay();

