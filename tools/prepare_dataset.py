from __future__ import annotations

import random
import shutil
from pathlib import Path


PROJECT_ROOT = Path(__file__).resolve().parents[1]
SOURCE_IMAGE_DIR = PROJECT_ROOT / "dataset" / "raw" / "labeled" / "images"
SOURCE_LABEL_DIR = PROJECT_ROOT / "dataset" / "raw" / "labeled" / "labels"
TRAIN_IMAGE_DIR = PROJECT_ROOT / "dataset" / "images" / "train"
VAL_IMAGE_DIR = PROJECT_ROOT / "dataset" / "images" / "val"
TRAIN_LABEL_DIR = PROJECT_ROOT / "dataset" / "labels" / "train"
VAL_LABEL_DIR = PROJECT_ROOT / "dataset" / "labels" / "val"
SUPPORTED_SUFFIXES = {".jpg", ".jpeg", ".png", ".bmp", ".webp"}
TRAIN_SPLIT = 0.8
SEED = 42


def reset_output_dirs() -> None:
    for directory in [TRAIN_IMAGE_DIR, VAL_IMAGE_DIR, TRAIN_LABEL_DIR, VAL_LABEL_DIR]:
        directory.mkdir(parents=True, exist_ok=True)
        for child in directory.iterdir():
            if child.name == ".gitkeep":
                continue
            if child.is_file():
                child.unlink()


def collect_labeled_pairs() -> list[tuple[Path, Path]]:
    pairs: list[tuple[Path, Path]] = []
    for image_path in SOURCE_IMAGE_DIR.iterdir():
        if image_path.suffix.lower() not in SUPPORTED_SUFFIXES:
            continue

        label_path = SOURCE_LABEL_DIR / f"{image_path.stem}.txt"
        if label_path.exists():
            pairs.append((image_path, label_path))

    return pairs


def copy_pair(image_path: Path, label_path: Path, image_target: Path, label_target: Path) -> None:
    shutil.copy2(image_path, image_target / image_path.name)
    shutil.copy2(label_path, label_target / label_path.name)


def main() -> None:
    if not SOURCE_IMAGE_DIR.exists() or not SOURCE_LABEL_DIR.exists():
        print("Expected labeled data in dataset/raw/labeled/images and dataset/raw/labeled/labels")
        print("Add labeled image/label pairs first, then run this script again.")
        return

    pairs = collect_labeled_pairs()
    if not pairs:
        print("No labeled image/label pairs were found.")
        print("Add files like dataset/raw/labeled/images/road1.jpg and dataset/raw/labeled/labels/road1.txt")
        return

    random.seed(SEED)
    random.shuffle(pairs)
    split_index = max(1, int(len(pairs) * TRAIN_SPLIT))
    train_pairs = pairs[:split_index]
    val_pairs = pairs[split_index:] or pairs[-1:]

    reset_output_dirs()

    for image_path, label_path in train_pairs:
        copy_pair(image_path, label_path, TRAIN_IMAGE_DIR, TRAIN_LABEL_DIR)

    for image_path, label_path in val_pairs:
        copy_pair(image_path, label_path, VAL_IMAGE_DIR, VAL_LABEL_DIR)

    print(f"Prepared dataset with {len(train_pairs)} train images and {len(val_pairs)} val images.")
    print("dataset.yaml is ready for YOLO training.")


if __name__ == "__main__":
    main()
