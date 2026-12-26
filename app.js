
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="theme-color" content="#0b1118">
  <title>WheelAngle | Measurement Application</title>
  <link rel="stylesheet" href="style.css">
</head>

<body>

<header class="topbar">
  <div>
    <h1>WHEEL<span>ANGLE</span></h1>
    <p>COMPUTER VISION · WHEEL MEASUREMENT</p>
  </div>
  <div class="system-tag">
    <span class="system-dot"></span> BROWSER EDITION
  </div>
</header>

<main class="dashboard">

  <section class="camera-panel panel">
    <div class="panel-heading">
      <div>
        <h2>LIVE CAMERA FEED</h2>
        <p>Red marker tracking and visual measurement</p>
      </div>
      <span id="cameraBadge" class="badge offline">
        CAMERA OFFLINE
      </span>
    </div>

    <div class="camera-stage" id="cameraStage">
      <video id="video" autoplay playsinline muted></video>
      <canvas id="viewCanvas" width="800" height="600"></canvas>

      <div class="camera-placeholder" id="placeholder">
        <div class="camera-icon">◉</div>
        <strong>CAMERA OFFLINE</strong>
        <span>Press START CAMERA to begin</span>
      </div>
    </div>

    <div class="camera-actions">
      <button class="button primary" id="startBtn">
        START CAMERA
      </button>
      <button class="button secondary" id="stopBtn" disabled>
        STOP CAMERA
      </button>
    </div>

    <p class="camera-note">
      Camera access requires your permission. Use HTTPS or localhost.
    </p>
  </section>

  <aside class="controls-panel panel">
    <h2 class="controls-title">CONTROLS</h2>

    <div class="control-section">
      <label for="zoom">DIGITAL ZOOM</label>
      <div class="control-value">
        <span id="zoomValue">1.0×</span>
      </div>
      <input id="zoom" type="range"
        min="0.5" max="12" step="0.1" value="1">
    </div>

    <div class="control-section">
      <label for="minArea">MINIMUM DETECTION AREA</label>
      <div class="control-value">
        <span id="areaValue">100 px</span>
      </div>
      <input id="minArea" type="range"
        min="30" max="2000" step="10" value="100">
    </div>

    <div class="control-section">
      <label>DETECTION STATUS</label>
      <div id="detectionStatus" class="status danger">
        <span class="status-dot"></span> NO MARKER
      </div>
    </div>

    <div class="control-section">
      <label>WHEEL CENTRE</label>
      <div id="centreValue" class="large-value">
        NOT CALIBRATED
      </div>

      <button id="calibrateBtn" class="button primary full">
        SELECT WHEEL CENTRE
      </button>

      <button id="resetBtn" class="button secondary full">
        RESET CENTRE
      </button>

      <p class="hint" id="calibrationHint">
        Select the centre by clicking on the camera image.
      </p>
    </div>

    <div class="control-section angle-section">
      <label>WHEEL ANGLE</label>
      <div id="angleValue" class="angle-value">---°</div>
      <p id="angleInfo" class="hint">
        Waiting for calibration
      </p>
    </div>

    <div class="control-section">
      <label>MARKER COORDINATES</label>
      <div id="coordinates" class="data-value">
        X: --- &nbsp; Y: ---
      </div>
    </div>

    <div class="control-section">
      <label>PROCESSING FPS</label>
      <div id="fpsValue" class="large-value">0.0 FPS</div>
      <p class="fps-caption">LIVE PROCESSING SPEED</p>
    </div>
  </aside>

</main>

<footer>
  <a href="index.html">← BACK TO WHEELANGLE HOME</a>
  <p>WHEELANGLE · COMPUTER VISION · ANGLE MEASUREMENT</p>
  <p>Made by Adam Sayed Ali</p>
</footer>

<script async src="https://docs.opencv.org/4.x/opencv.js"></script>
<script src="script.js"></script>

</body>
</html>
