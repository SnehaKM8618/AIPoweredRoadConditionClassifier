# Pothole Dataset Starter

This folder is a YOLO-ready starter dataset structure for training a pothole detector.

## Structure

```text
dataset/
  raw/
    unlabeled/
    labeled/
  images/
    train/
    val/
  labels/
    train/
    val/
```

## How to use

1. Put your road images into `dataset/raw/unlabeled/`.
2. Label them with a tool such as LabelImg, CVAT, or Roboflow.
3. Save YOLO-format label files in `dataset/raw/labeled/labels/`.
4. Keep the matching images in `dataset/raw/labeled/images/`.
5. Run the dataset preparation script:

```powershell
python tools/prepare_dataset.py
```

## YOLO Label Format

Each `.txt` file must match an image with the same filename.

Example:

```text
0 0.512500 0.673611 0.187500 0.152778
```

Format:

```text
class_id x_center y_center width height
```

All values are normalized from `0` to `1`.

For this project:

- `0` = pothole

## Notes

- Training quality depends on real labeled pothole images. This starter does not include real pothole samples.
- Use diverse images: daylight, night, wet roads, shadows, urban roads, highways, different camera angles.
- Try to include both damaged and normal road scenes to reduce false positives.
