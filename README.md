# AI-Powered Real-Time Road Hazard Detection and Smart Alert System

This project is a Flask-based web application for live road hazard detection using a browser camera, GPS tagging, voice alerts, and dashboard visualization.

## Features

- Live video capture from browser camera
- Real-time hazard detection API
- YOLOv8 support when a trained model is available
- Heuristic fallback detector for demo/testing mode
- Voice alerts for high-severity hazards
- GPS-tagged hazard logging
- MongoDB storage support with JSON fallback
- Leaflet map and analytics dashboard

## Project Structure

```text
.
|-- app.py
|-- requirements.txt
|-- services/
|   |-- detection.py
|   `-- storage.py
|-- static/
|   |-- css/style.css
|   `-- js/app.js
|-- templates/
|   `-- index.html
`-- data/
```

## Setup

1. Create and activate a virtual environment.
2. Install dependencies:

```powershell
python -m pip install -r requirements.txt
```

3. Optional environment variables:

```powershell
$env:YOLO_MODEL_PATH="models/pothole.pt"
$env:YOLO_CONFIDENCE="0.45"
$env:YOLO_IOU="0.55"
$env:ENABLE_YOLO_HEURISTIC_FALLBACK="false"
$env:ENABLE_SPEED_BREAKERS="false"
$env:MONGODB_URI="mongodb://localhost:27017"
$env:MONGODB_DB="road_hazards"
$env:MONGODB_COLLECTION="hazards"
```

4. Run the app:

```powershell
python app.py
```

5. Open `http://127.0.0.1:5000`

## Notes

- If `ultralytics` is installed and `YOLO_MODEL_PATH` points to a valid trained model, the app uses YOLOv8 with a stricter default confidence threshold.
- The heuristic detector is only a demo fallback. When YOLO is loaded, heuristic fallback is disabled by default because it can create false pothole alerts.
- Speed-breaker heuristics are disabled by default. Set `ENABLE_SPEED_BREAKERS=true` only if you want those alerts.
- Without a trained model or MongoDB connection, the app still runs using local JSON storage and a simple OpenCV heuristic detector.
- Real pothole accuracy depends on real labeled road images. A model trained on a tiny or synthetic dataset may load successfully but still have poor precision and recall.
- For real mobile usage, camera and geolocation work best over `https` or `localhost`.
