import base64
import io
import os
from datetime import datetime, timezone
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

PROJECT_ROOT = Path(__file__).resolve().parents[1]
LOCAL_YOLO_CONFIG_DIR = Path(".yolo_config").resolve()
LOCAL_YOLO_CONFIG_DIR.mkdir(parents=True, exist_ok=True)
os.environ.setdefault("YOLO_CONFIG_DIR", str(LOCAL_YOLO_CONFIG_DIR))

try:
    from ultralytics import YOLO
except Exception:  # pragma: no cover - optional dependency
    YOLO = None


class RoadHazardDetector:
    def __init__(self):
        default_model = PROJECT_ROOT / "models" / "pothole.pt"
        self.model_path = os.getenv("YOLO_MODEL_PATH", str(default_model))
        self.conf_threshold = float(os.getenv("YOLO_CONFIDENCE", "0.45"))
        self.iou_threshold = float(os.getenv("YOLO_IOU", "0.55"))
        self.use_model_fallback = self._env_flag("ENABLE_YOLO_HEURISTIC_FALLBACK", False)
        self.detect_speed_breakers = self._env_flag("ENABLE_SPEED_BREAKERS", True)
        self.allowed_labels = {
            label.strip().lower()
            for label in os.getenv("YOLO_ALLOWED_LABELS", "pothole,road-crack,speed-breaker,road-damage").split(",")
            if label.strip()
        }
        self._model = None
        self.mode = "heuristic-demo"
        self.fallback_mode = "heuristic"

        if not YOLO:
            print("Note: 'ultralytics' package not found. YOLOv8 detection is disabled.")

        if YOLO and Path(self.model_path).exists():
            try:
                self._model = YOLO(self.model_path)
                self.mode = "yolov8"
                print(f"Successfully loaded YOLO model from {self.model_path}")
            except Exception as e:
                print(f"Failed to load YOLO model: {e}")
                self._model = None
        elif YOLO:
            print(f"YOLO model file not found at: {self.model_path}")

    def detect_from_base64(self, image_data, latitude=None, longitude=None):
        frame = self._decode_image(image_data)
        if frame is None:
            return []

        detector_mode = self.mode
        detections = []

        if self._model:
            detections = self._run_yolo(frame)
            detections.extend(self._run_heuristic(frame))
            if not detections and self.use_model_fallback:
                detections = self._run_heuristic(frame)
                detector_mode = "yolov8-fallback"
        else:
            detections = self._run_heuristic(frame)

        if self.detect_speed_breakers:
            detections.extend(self._detect_speed_breakers(frame))
        detections = self._dedupe_detections(detections)

        timestamp = datetime.now(timezone.utc).isoformat()

        normalized = []
        for item in detections:
            severity = self._severity_from_confidence(item["confidence"])
            normalized.append(
                {
                    "label": item["label"],
                    "confidence": round(float(item["confidence"]), 3),
                    "severity": severity,
                    "bbox": item["bbox"],
                    "latitude": latitude,
                    "longitude": longitude,
                    "timestamp": timestamp,
                    "detector_mode": detector_mode,
                }
            )

        return normalized

    def _run_yolo(self, frame):
        results = self._model.predict(
            frame,
            conf=self.conf_threshold,
            iou=self.iou_threshold,
            verbose=False,
            max_det=8,
        )
        output = []

        for result in results:
            names = result.names
            for box in result.boxes:
                confidence = float(box.conf[0])
                class_id = int(box.cls[0])
                label = names.get(class_id, "road-hazard")
                x1, y1, x2, y2 = [int(v) for v in box.xyxy[0].tolist()]
                bbox = {"x": x1, "y": y1, "width": x2 - x1, "height": y2 - y1}
                label = self._classify_detection_region(frame, bbox, label)
                if self.allowed_labels and label.lower() not in self.allowed_labels:
                    continue
                output.append(
                    {
                        "label": label,
                        "confidence": confidence,
                        "bbox": bbox,
                    }
                )

        return output

    def _run_heuristic(self, frame):
        height, width = frame.shape[:2]
        roi_start = int(height * 0.28)
        roi = frame[roi_start:, :]

        gray = cv2.cvtColor(roi, cv2.COLOR_BGR2GRAY)
        clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
        enhanced = clahe.apply(gray)
        blurred = cv2.GaussianBlur(enhanced, (7, 7), 0)

        # Potholes often appear as darker irregular regions on the road surface.
        _, dark_regions = cv2.threshold(
            blurred, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU
        )
        kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))
        dark_regions = cv2.morphologyEx(dark_regions, cv2.MORPH_OPEN, kernel)
        dark_regions = cv2.morphologyEx(dark_regions, cv2.MORPH_CLOSE, kernel)

        edges = cv2.Canny(blurred, 35, 110)
        combined = cv2.bitwise_or(dark_regions, edges)
        contours, _ = cv2.findContours(
            combined, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE
        )

        detections = []
        frame_height, frame_width = gray.shape
        min_area = max(500, int(frame_width * frame_height * 0.002))

        for contour in contours:
            area = cv2.contourArea(contour)
            if area < min_area:
                continue

            x, y, w, h = cv2.boundingRect(contour)
            aspect_ratio = w / max(h, 1)
            if aspect_ratio > 6 or aspect_ratio < 0.35:
                continue

            image_area = frame_width * frame_height
            box_area = w * h
            if box_area > image_area * 0.22:
                continue

            touches_left = x <= int(frame_width * 0.02)
            touches_right = x + w >= int(frame_width * 0.98)
            touches_top = y <= int(frame_height * 0.02)
            touches_bottom = y + h >= int(frame_height * 0.98)
            if sum([touches_left, touches_right, touches_top, touches_bottom]) >= 2:
                continue

            center_x = x + (w / 2)
            center_y = y + (h / 2)
            if not (frame_width * 0.1 <= center_x <= frame_width * 0.9):
                continue
            if not (frame_height * 0.12 <= center_y <= frame_height * 0.92):
                continue

            extent = area / max(w * h, 1)
            if extent < 0.18:
                continue

            mean_darkness = float(np.mean(gray[y : y + h, x : x + w]))
            if mean_darkness > 138:
                continue

            # Painted lane markings and zebra crossings often create tall bright boxes.
            if h > w * 1.18:
                continue

            darkness_score = max(0.0, (140.0 - mean_darkness) / 140.0)
            area_score = min(1.0, area / float(frame_width * frame_height * 0.08))
            shape_score = min(1.0, box_area / float(image_area * 0.05))
            confidence = min(
                0.95,
                0.28
                + (darkness_score * 0.30)
                + (extent * 0.14)
                + (area_score * 0.18)
                + (shape_score * 0.12),
            )

            if confidence < 0.52:
                continue

            detections.append(
                {
                    "label": self._classify_surface_hazard(
                        aspect_ratio=aspect_ratio,
                        extent=extent,
                        mean_darkness=mean_darkness,
                        box_area=box_area,
                        image_area=image_area,
                    ),
                    "confidence": confidence,
                    "bbox": {
                        "x": x,
                        "y": y + roi_start,
                        "width": w,
                        "height": h,
                    },
                }
            )

        detections.sort(key=lambda item: item["confidence"], reverse=True)
        return detections[:6]

    @staticmethod
    def _classify_surface_hazard(aspect_ratio, extent, mean_darkness, box_area, image_area):
        if aspect_ratio >= 2.4 and extent <= 0.46:
            return "road-crack"
        if aspect_ratio >= 3.2:
            return "road-crack"
        if mean_darkness <= 118 and 0.45 <= aspect_ratio <= 2.2:
            return "pothole"
        if box_area >= image_area * 0.018 and 0.55 <= aspect_ratio <= 2.4:
            return "pothole"
        return "road-crack"

    @staticmethod
    def _classify_detection_region(frame, bbox, model_label):
        x = max(0, int(bbox["x"]))
        y = max(0, int(bbox["y"]))
        w = max(1, int(bbox["width"]))
        h = max(1, int(bbox["height"]))
        crop = frame[y : y + h, x : x + w]
        if crop.size == 0:
            return model_label

        gray = cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY)
        blurred = cv2.GaussianBlur(gray, (5, 5), 0)
        aspect_ratio = w / max(h, 1)
        mean_value = float(np.mean(gray))
        dark_ratio = float(np.mean(gray < 95))
        bright_ratio = float(np.mean(gray > 170))
        edges = cv2.Canny(blurred, 45, 130)
        edge_ratio = float(np.mean(edges > 0))

        row_brightness = np.mean(gray, axis=1)
        bright_rows = float(np.mean(row_brightness > 150))
        dark_rows = float(np.mean(row_brightness < 105))

        if aspect_ratio >= 2.2 and bright_rows >= 0.18 and bright_ratio >= 0.10:
            return "speed-breaker"
        if aspect_ratio >= 2.2 and dark_rows >= 0.12:
            return "road-crack"
        if aspect_ratio >= 2.8 and edge_ratio >= 0.05:
            return "road-crack"
        if aspect_ratio >= 2.4 and dark_ratio < 0.32:
            return "road-crack"
        if 0.45 <= aspect_ratio <= 2.4 and (dark_ratio >= 0.18 or mean_value <= 125):
            return "pothole"
        if model_label in {"pothole", "road-crack", "speed-breaker"}:
            return model_label
        return "road-damage"

    def _detect_speed_breakers(self, frame):
        height, width = frame.shape[:2]
        roi_start = int(height * 0.48)
        roi = frame[roi_start:, :]
        gray = cv2.cvtColor(roi, cv2.COLOR_BGR2GRAY)
        blurred = cv2.GaussianBlur(gray, (5, 5), 0)

        _, bright_regions = cv2.threshold(blurred, 170, 255, cv2.THRESH_BINARY)
        kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (19, 7))
        bright_regions = cv2.morphologyEx(bright_regions, cv2.MORPH_CLOSE, kernel)
        contours, _ = cv2.findContours(
            bright_regions, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE
        )

        detections = []
        roi_area = gray.shape[0] * gray.shape[1]
        stripe_boxes = []

        for contour in contours:
            area = cv2.contourArea(contour)
            if area < max(500, int(roi_area * 0.002)):
                continue

            x, y, w, h = cv2.boundingRect(contour)
            aspect_ratio = w / max(h, 1)
            if h > gray.shape[0] * 0.28:
                continue

            center_x = x + (w / 2)
            if not (gray.shape[1] * 0.12 <= center_x <= gray.shape[1] * 0.88):
                continue

            mean_brightness = float(np.mean(gray[y : y + h, x : x + w]))
            if mean_brightness < 165:
                continue

            if 0.28 <= aspect_ratio <= 1.2 and h > gray.shape[0] * 0.12:
                stripe_boxes.append((x, y, w, h, mean_brightness))
                continue

            if aspect_ratio < 2.8 or aspect_ratio > 14:
                continue
            if w < gray.shape[1] * 0.18:
                continue

            brightness_score = max(0.0, (mean_brightness - 155.0) / 100.0)
            width_score = min(0.2, w / float(gray.shape[1]) * 0.25)
            shape_score = min(0.16, max(0.0, (aspect_ratio - 2.8) * 0.025))
            confidence = min(0.9, 0.34 + brightness_score + width_score + shape_score)
            if confidence >= 0.55:
                detections.append(
                    {
                        "label": "speed-breaker",
                        "confidence": confidence,
                        "bbox": {
                            "x": x,
                            "y": y + roi_start,
                            "width": w,
                            "height": h,
                        },
                    }
                )

        if len(stripe_boxes) >= 3:
            stripe_boxes.sort(key=lambda item: item[0])
            xs = [item[0] for item in stripe_boxes]
            ys = [item[1] for item in stripe_boxes]
            x2s = [item[0] + item[2] for item in stripe_boxes]
            y2s = [item[1] + item[3] for item in stripe_boxes]
            avg_brightness = sum(item[4] for item in stripe_boxes) / len(stripe_boxes)
            cluster_width = max(x2s) - min(xs)
            cluster_height = max(y2s) - min(ys)

            if cluster_width > gray.shape[1] * 0.28 and cluster_height > gray.shape[0] * 0.10:
                confidence = min(
                    0.93,
                    0.54
                    + min(0.18, len(stripe_boxes) * 0.03)
                    + min(0.12, cluster_width / float(gray.shape[1]) * 0.16)
                    + max(0.0, (avg_brightness - 170.0) / 255.0),
                )
                detections.append(
                    {
                        "label": "speed-breaker",
                        "confidence": confidence,
                        "bbox": {
                            "x": min(xs),
                            "y": min(ys) + roi_start,
                            "width": cluster_width,
                            "height": cluster_height,
                        },
                    }
                )

        detections.sort(key=lambda item: item["confidence"], reverse=True)
        return detections[:3]

    @staticmethod
    def _dedupe_detections(detections):
        deduped = []
        for detection in sorted(
            detections,
            key=lambda item: RoadHazardDetector._detection_rank(item),
            reverse=True,
        ):
            keep = True
            for existing in deduped:
                if RoadHazardDetector._iou(detection["bbox"], existing["bbox"]) > 0.38:
                    keep = False
                    break
            if keep:
                deduped.append(detection)
        return deduped

    @staticmethod
    def _detection_rank(detection):
        label_bias = {
            "speed-breaker": 0.08,
            "pothole": 0.04,
            "road-crack": 0.0,
        }.get(detection.get("label"), 0.0)
        return float(detection.get("confidence", 0.0)) + label_bias

    @staticmethod
    def _iou(box_a, box_b):
        ax1, ay1 = box_a["x"], box_a["y"]
        ax2, ay2 = ax1 + box_a["width"], ay1 + box_a["height"]
        bx1, by1 = box_b["x"], box_b["y"]
        bx2, by2 = bx1 + box_b["width"], by1 + box_b["height"]

        inter_x1 = max(ax1, bx1)
        inter_y1 = max(ay1, by1)
        inter_x2 = min(ax2, bx2)
        inter_y2 = min(ay2, by2)
        if inter_x2 <= inter_x1 or inter_y2 <= inter_y1:
            return 0.0

        inter_area = (inter_x2 - inter_x1) * (inter_y2 - inter_y1)
        area_a = box_a["width"] * box_a["height"]
        area_b = box_b["width"] * box_b["height"]
        union = area_a + area_b - inter_area
        return inter_area / union if union else 0.0

    @staticmethod
    def _decode_image(image_data):
        try:
            header, encoded = image_data.split(",", 1)
            _ = header
            raw = base64.b64decode(encoded)
            image = Image.open(io.BytesIO(raw)).convert("RGB")
            rgb = np.array(image)
            return cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)
        except Exception:
            return None

    @staticmethod
    def _severity_from_confidence(confidence):
        if confidence >= 0.8:
            return "high"
        if confidence >= 0.6:
            return "medium"
        return "low"

    @staticmethod
    def _env_flag(name, default=False):
        value = os.getenv(name)
        if value is None:
            return default
        return value.strip().lower() in {"1", "true", "yes", "on"}
