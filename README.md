
# WheelAngle

### Computer Vision-Based Wheel Measurement

**Measure motion. Understand rotation.**

WheelAngle is a browser-based computer vision measurement platform designed to detect a coloured marker and calculate its angular position relative to a manually calibrated wheel centre.

The application uses a camera feed and OpenCV.js to process images, identify a red marker, track its coordinates, and calculate its angular position in real time.

**Made by Adam Sayed Ali**

---

## Table of Contents

1. About the Project
2. Project Goals
3. Features
4. How It Works
5. Measurement Mathematics
6. Computer Vision
7. Application Interface
8. Technology Stack
9. Project Structure
10. Installation
11. Running Locally
12. Camera Permissions
13. Using WheelAngle
14. Configuration
15. Browser Compatibility
16. Current Limitations
17. Future Development
18. Privacy
19. License
20. Credits

---

## 1. About the Project

WheelAngle explores the use of computer vision for wheel measurement.

The application identifies a red marker within a camera image and calculates its angular position relative to a selected reference point.

Rather than relying on a physical angle sensor, WheelAngle uses image processing and coordinate-based mathematics.

The project has a browser edition that runs using HTML, CSS, JavaScript, OpenCV.js, and the browser's camera interface.

The goal is to provide a clear and accessible measurement interface with live visual feedback.

## 2. Project Goals

The main objectives are:

- Detect a coloured marker using computer vision.
- Track the marker's position in a camera image.
- Allow manual calibration of the wheel centre.
- Calculate angular position using coordinate geometry.
- Display measurement information in real time.
- Provide adjustable detection settings.
- Make the application accessible through a web browser.
- Create a clean and professional user interface.

## 3. Features

### Real-Time Camera Processing

WheelAngle uses the browser camera interface to access a live video stream after the user grants permission.

### Red Marker Detection

The application uses HSV colour filtering to identify red regions in the image.

### Manual Centre Calibration

Users can select the wheel centre directly on the camera image.

This point becomes the reference for angle calculations.

### Angular Position

The application calculates the marker's angle relative to the calibrated centre.

The displayed angle is normalized to a range of 0° to 360°.

### Digital Zoom

An adjustable zoom control helps users inspect the camera image.

### Detection Area

The minimum detection area can be adjusted to filter out small regions.

### Marker Coordinates

The application displays the detected marker's X and Y image coordinates.

### Processing FPS

The interface reports the approximate processing frame rate.

## 4. How It Works

WheelAngle follows a computer vision processing pipeline.

1. The camera provides a live image.
2. The image is processed using OpenCV.js.
3. The image is converted into HSV colour space.
4. Red colour ranges are filtered.
5. Morphological operations help reduce noise.
6. Connected components are analysed.
7. A suitable marker candidate is selected.
8. The marker coordinates are calculated.
9. The marker position is compared with the calibrated centre.
10. The angular position is calculated and displayed.

## 5. Measurement Mathematics

WheelAngle uses coordinate geometry to calculate angular position.

Let:

- Cx = wheel centre X coordinate
- Cy = wheel centre Y coordinate
- Mx = marker X coordinate
- My = marker Y coordinate

The coordinate differences are:

dx = Mx - Cx

dy = My - Cy

The angle is calculated using:

angle = atan2(dy, dx) × 180 / π

If the result is negative, 360° is added to normalize it.

The final angle is displayed between 0° and 360°.

The measurement depends on the selected centre and the detected marker position.

## 6. Computer Vision

The browser edition uses OpenCV.js.

### Colour Space

The camera image is converted from RGB to HSV.

HSV separates hue from saturation and brightness, making colour-based filtering possible.

### Red Colour Filtering

Two red hue ranges are used because red appears on both sides of the HSV hue scale.

The current ranges are:

- Lower range: [0, 100, 55] to [12, 255, 255]
- Upper range: [168, 100, 55] to [180, 255, 255]

### Noise Reduction

Morphological opening and closing are applied to the binary mask.

These operations help remove small noise and improve the detected regions.

### Connected Components

Connected components are analysed to identify candidate marker regions.

Candidates are evaluated using their area, dimensions, and fill ratio.

The previous marker position can also influence candidate selection.

## 7. Application Interface

The application includes:

| Interface element | Purpose |
|---|---|
| Live camera feed | Displays the camera image |
| Start Camera | Starts camera processing |
| Stop Camera | Stops the camera stream |
| Digital Zoom | Adjusts image zoom |
| Minimum Detection Area | Changes the detection threshold |
| Detection Status | Reports marker detection |
| Wheel Centre | Displays calibration information |
| Select Wheel Centre | Enables centre selection |
| Reset Centre | Resets calibration |
| Wheel Angle | Displays calculated angular position |
| Marker Coordinates | Displays marker coordinates |
| Processing FPS | Displays processing speed |

## 8. Technology Stack

| Technology | Purpose |
|---|---|
| HTML5 | Page structure |
| CSS3 | Interface styling |
| JavaScript | Application logic |
| OpenCV.js | Image processing |
| HTML Canvas | Camera image and overlays |
| WebRTC getUserMedia | Camera access |
| GitHub Pages | Website hosting |

## 9. Project Structure

```text
WheelAngle/
│
├── index.html       # Homepage
├── home.css         # Homepage styling
├── app.html         # Camera application
├── style.css        # Application styling
├── script.js        # Computer vision logic
└── README.md        # Project documentation
```

## 10. Installation

WheelAngle is designed to run in a modern web browser.

To obtain the source code:

1. Open the GitHub repository.
2. Select the Code button.
3. Download the repository as a ZIP file.
4. Extract the files.

Repository:

https://github.com/adamcool2017/WheelAngle

## 11. Running Locally

Camera access generally requires HTTPS or localhost.

For local development, use a local development server.

For example, with Python installed:

```bash
python -m http.server 8000
```

Then open:

http://localhost:8000

The homepage should load first.

Select **Try It for Free** to open the camera application.

## 12. Camera Permissions

The browser will request permission before accessing the camera.

The user must allow camera access for the application to operate.

If the camera does not start:

- Check browser camera permissions.
- Make sure another application is not using the camera.
- Confirm the site is served through HTTPS or localhost.
- Check that the selected camera is available.

WheelAngle does not start the camera simply by opening the homepage.

## 13. Using WheelAngle

1. Open the WheelAngle website.
2. Select Try It for Free.
3. Open the camera application.
4. Press Start Camera.
5. Allow camera permission.
6. Position the red marker within the camera view.
7. Select the wheel centre.
8. Observe the detected marker and angle.
9. Adjust detection settings if necessary.
10. Press Stop Camera when finished.

For best results, use a clearly visible red marker and keep the wheel centre within the camera image.

## 14. Configuration

The browser edition provides several adjustable settings.

### Digital Zoom

Changes the displayed camera zoom.

### Minimum Detection Area

Controls the minimum connected-component area accepted as a marker candidate.

### Camera Resolution

The current camera request targets 640 × 480 pixels.

The browser may select a different resolution depending on the available device.

## 15. Browser Compatibility

WheelAngle is designed for modern browsers that support:

- JavaScript
- HTML Canvas
- WebRTC camera access
- getUserMedia
- WebAssembly

Camera access requires a secure context such as HTTPS or localhost.

Actual performance depends on the browser, device, camera, and processing environment.

## 16. Current Limitations

WheelAngle is an experimental measurement project.

Current limitations include:

- The wheel centre must be selected manually.
- Detection depends on lighting and marker visibility.
- Other red objects in the camera view may affect detection.
- Digital zoom does not increase the camera's optical resolution.
- Browser processing performance varies by device.
- The measurement depends on camera positioning and calibration.
- The application reports image-based angular position, not a certified physical measurement.

The browser edition should be tested under different camera and lighting conditions before being relied upon for measurements.

## 17. Future Development

Potential future improvements include:

- Improved marker tracking.
- Better calibration tools.
- Additional visual measurement information.
- Improved mobile interface.
- Expanded measurement controls.
- Performance optimization.
- Further camera integration.

These are development possibilities, not features currently guaranteed to be available.

## 18. Privacy

The browser edition requests camera access only when the user starts the camera.

The application processes the camera feed in the browser.

The project does not currently require an account or a dedicated application server for its basic measurement workflow.

Users should review their browser permissions and the source code before using the application.

## 19. License

No separate open-source license is currently specified.

Unless a license is added to this repository, the source code should not be assumed to be freely reusable or redistributable.

## 20. Credits

**Project:** WheelAngle

**Creator:** Adam Sayed Ali

**Category:** Computer Vision · Engineering · Measurement

**Platform:** Web Browser

**Core technology:** OpenCV.js

---

## WheelAngle

**Measure motion. Understand rotation.**

Made by Adam Sayed Ali.
