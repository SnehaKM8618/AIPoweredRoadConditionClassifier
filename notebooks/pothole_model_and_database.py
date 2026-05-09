from __future__ import annotations

import json
import os
import shutil
import uuid
from datetime import datetime, timezone
from itertools import repeat
from pathlib import Path

# Keep Ultralytics settings inside the project to avoid AppData permission issues.
PROJECT_ROOT = Path(__file__).resolve().parents[1]
LOCAL_CONFIG_DIR = PROJECT_ROOT / ".yolo_config"
LOCAL_CONFIG_DIR.mkdir(parents=True, exist_ok=True)
os.environ.setdefault("YOLO_CONFIG_DIR", str(LOCAL_CONFIG_DIR))

import cv2  # noqa: E402
import numpy as np  # noqa: E402
import yaml  # noqa: E402
from ultralytics import YOLO  # noqa: E402
from ultralytics.data.dataset import HELP_URL, DATASET_CACHE_VERSION, YOLODataset  # noqa: E402
from ultralytics.data.utils import get_hash, save_dataset_cache_file, verify_image_label  # noqa: E402
from ultralytics.utils import LOGGER, TQDM  # noqa: E402

try:
    from pymongo import MongoClient
except Exception:
    MongoClient = None


DATASET_DIR = PROJECT_ROOT / "dataset"
MODEL_DIR = PROJECT_ROOT / "models"
RUNS_DIR = PROJECT_ROOT / "runs"
DATA_DIR = PROJECT_ROOT / "data"
DATASET_YAML = PROJECT_ROOT / "dataset.yaml"
BEST_MODEL_PATH = MODEL_DIR / "pothole.pt"
JSON_FALLBACK_PATH = DATA_DIR / "hazards_from_notebook.json"

MONGODB_URI = os.getenv("MONGODB_URI", "")
MONGODB_DB = os.getenv("MONGODB_DB", "road_hazards")
MONGODB_COLLECTION = os.getenv("MONGODB_COLLECTION", "hazards")

MODEL_DIR.mkdir(exist_ok=True)
DATA_DIR.mkdir(exist_ok=True)


def patch_ultralytics_cache_labels() -> None:
    def sequential_cache_labels(self, path: Path = Path("./labels.cache")) -> dict:
        x = {"labels": []}
        nm, nf, ne, nc, msgs = 0, 0, 0, 0, []
        desc = f"{self.prefix}Scanning {path.parent / path.stem}..."
        total = len(self.im_files)
        nkpt, ndim = self.data.get("kpt_shape", (0, 0))

        if self.use_keypoints and (nkpt <= 0 or ndim not in {2, 3}):
            raise ValueError(
                "'kpt_shape' in data.yaml missing or incorrect. Should be a list with [number of "
                "keypoints, number of dims (2 for x,y or 3 for x,y,visible)]"
            )

        results = []
        for args in zip(
            self.im_files,
            self.label_files,
            repeat(self.prefix),
            repeat(self.use_keypoints),
            repeat(len(self.data["names"])),
            repeat(nkpt),
            repeat(ndim),
            repeat(self.single_cls),
        ):
            results.append(verify_image_label(args))

        pbar = TQDM(results, desc=desc, total=total)
        for im_file, lb, shape, segments, keypoint, nm_f, nf_f, ne_f, nc_f, msg in pbar:
            nm += nm_f
            nf += nf_f
            ne += ne_f
            nc += nc_f
            if im_file:
                x["labels"].append(
                    {
                        "im_file": im_file,
                        "shape": shape,
                        "cls": lb[:, 0:1],
                        "bboxes": lb[:, 1:],
                        "segments": segments,
                        "keypoints": keypoint,
                        "normalized": True,
                        "bbox_format": "xywh",
                    }
                )
            if msg:
                msgs.append(msg)
            pbar.desc = f"{desc} {nf} images, {nm + ne} backgrounds, {nc} corrupt"
        pbar.close()

        if msgs:
            LOGGER.info("\n".join(msgs))
        if nf == 0:
            LOGGER.warning(f"{self.prefix}No labels found in {path}. {HELP_URL}")

        x["hash"] = get_hash(self.label_files + self.im_files)
        x["results"] = nf, nm, ne, nc, len(self.im_files)
        x["msgs"] = msgs
        if x["labels"]:
            save_dataset_cache_file(self.prefix, path, x, DATASET_CACHE_VERSION)
        return x

    YOLODataset.cache_labels = sequential_cache_labels


class NotebookHazardRepository:
    def __init__(self, mongo_uri: str = ""):
        self.mode = "json"
        self.collection = None
        self.json_path = JSON_FALLBACK_PATH

        if MongoClient and mongo_uri:
            try:
                client = MongoClient(mongo_uri, serverSelectionTimeoutMS=1500)
                client.admin.command("ping")
                db = client[MONGODB_DB]
                self.collection = db[MONGODB_COLLECTION]
                self.mode = "mongodb"
            except Exception as exc:
                print(f"MongoDB unavailable, using JSON fallback: {exc}")

    def _read_json(self):
        if not self.json_path.exists():
            return []
        try:
            return json.loads(self.json_path.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            return []

    def save_many(self, items):
        if self.collection is not None:
            if items:
                self.collection.insert_many(items)
            return

        existing = self._read_json()
        existing.extend(items)
        self.json_path.write_text(json.dumps(existing, indent=2), encoding="utf-8")


def ensure_dataset_yaml() -> None:
    dataset_config = {
        "path": str(DATASET_DIR),
        "train": "images/train",
        "val": "images/val",
        "names": {0: "pothole"},
    }
    DATASET_YAML.write_text(yaml.safe_dump(dataset_config, sort_keys=False), encoding="utf-8")
    print(f"Dataset YAML ready at {DATASET_YAML}")


def validate_dataset() -> None:
    required_paths = [
        DATASET_DIR / "images" / "train",
        DATASET_DIR / "images" / "val",
        DATASET_DIR / "labels" / "train",
        DATASET_DIR / "labels" / "val",
    ]
    missing = [str(path) for path in required_paths if not path.exists()]
    if missing:
        raise FileNotFoundError("Missing dataset folders:\n- " + "\n- ".join(missing))


def build_model():
    try:
        print("Loading pretrained backbone from yolov8n.pt")
        return YOLO("yolov8n.pt"), True
    except Exception as exc:
        print(f"Pretrained weights unavailable, falling back to yolov8n.yaml: {exc}")
        return YOLO("yolov8n.yaml"), False


def train_model(epochs: int = 1, imgsz: int = 640, batch: int = 4) -> Path:
    model, using_pretrained = build_model()
    print(f"Training start. Pretrained weights loaded: {using_pretrained}")

    model.train(
        data=str(DATASET_YAML),
        epochs=epochs,
        imgsz=imgsz,
        batch=batch,
        project=str(RUNS_DIR),
        name="pothole_training",
        exist_ok=True,
        patience=5,
        pretrained=using_pretrained,
        device="cpu",
        workers=0,
    )

    trained_best = RUNS_DIR / "pothole_training" / "weights" / "best.pt"
    trained_last = RUNS_DIR / "pothole_training" / "weights" / "last.pt"

    if trained_best.exists():
        shutil.copy2(trained_best, BEST_MODEL_PATH)
        print(f"Saved trained model to {BEST_MODEL_PATH}")
        return BEST_MODEL_PATH
    if trained_last.exists():
        shutil.copy2(trained_last, BEST_MODEL_PATH)
        print(f"Saved fallback trained model to {BEST_MODEL_PATH}")
        return BEST_MODEL_PATH

    raise FileNotFoundError("Training finished, but no weight file was found.")


def validate_model(model_path: Path) -> None:
    model = YOLO(str(model_path))
    metrics = model.val(data=str(DATASET_YAML), device="cpu", workers=0)
    print("Validation complete.")
    print(metrics)


def severity_from_confidence(confidence: float) -> str:
    if confidence >= 0.80:
        return "high"
    if confidence >= 0.60:
        return "medium"
    return "low"


def detect_and_store(model_path: Path, image_path: str, latitude=None, longitude=None, conf: float = 0.35):
    repository = NotebookHazardRepository(MONGODB_URI)
    model = YOLO(str(model_path))
    results = model.predict(source=image_path, conf=conf, verbose=False, device="cpu")
    records = []

    for result in results:
        names = result.names
        for box in result.boxes:
            score = float(box.conf[0])
            class_id = int(box.cls[0])
            x1, y1, x2, y2 = [int(v) for v in box.xyxy[0].tolist()]
            records.append(
                {
                    "id": str(uuid.uuid4()),
                    "label": names.get(class_id, "pothole"),
                    "confidence": round(score, 4),
                    "severity": severity_from_confidence(score),
                    "bbox": {
                        "x": x1,
                        "y": y1,
                        "width": x2 - x1,
                        "height": y2 - y1,
                    },
                    "latitude": latitude,
                    "longitude": longitude,
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                    "detector_mode": "yolov8",
                    "source_image": image_path,
                }
            )

    repository.save_many(records)
    print(f"Storage mode: {repository.mode}")
    print(f"Saved detections: {len(records)}")
    return records


def find_sample_image() -> Path | None:
    val_dir = DATASET_DIR / "images" / "val"
    for pattern in ("*.jpg", "*.jpeg", "*.png", "*.bmp", "*.webp"):
        matches = list(val_dir.glob(pattern))
        if matches:
            return matches[0]
    return None


def main() -> None:
    print(f"Project root: {PROJECT_ROOT}")
    patch_ultralytics_cache_labels()
    ensure_dataset_yaml()
    validate_dataset()

    epochs = int(os.getenv("POTHOLE_EPOCHS", "10"))
    batch = int(os.getenv("POTHOLE_BATCH", "4"))
    imgsz = int(os.getenv("POTHOLE_IMGSZ", "640"))

    model_path = train_model(epochs=epochs, imgsz=imgsz, batch=batch)
    validate_model(model_path)

    sample_image = find_sample_image()
    if sample_image is None:
        print("No validation image found for inference.")
        return

    records = detect_and_store(
        model_path=model_path,
        image_path=str(sample_image),
        latitude=12.9716,
        longitude=77.5946,
    )
    if records:
        print("First detection record:")
        print(json.dumps(records[0], indent=2))


if __name__ == "__main__":
    main()
