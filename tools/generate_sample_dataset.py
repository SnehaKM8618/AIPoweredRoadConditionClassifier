from __future__ import annotations

import math
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter


PROJECT_ROOT = Path(__file__).resolve().parents[1]
IMAGE_DIR = PROJECT_ROOT / "dataset" / "raw" / "labeled" / "images"
LABEL_DIR = PROJECT_ROOT / "dataset" / "raw" / "labeled" / "labels"
UNLABELED_DIR = PROJECT_ROOT / "dataset" / "raw" / "unlabeled"

WIDTH = 960
HEIGHT = 540
COUNT = 16
SEED = 42


def ensure_dirs() -> None:
    IMAGE_DIR.mkdir(parents=True, exist_ok=True)
    LABEL_DIR.mkdir(parents=True, exist_ok=True)
    UNLABELED_DIR.mkdir(parents=True, exist_ok=True)


def draw_gradient_road(draw: ImageDraw.ImageDraw) -> None:
    horizon_y = int(HEIGHT * 0.38)
    road_top_width = int(WIDTH * 0.12)
    road_bottom_width = int(WIDTH * 0.9)
    center_x = WIDTH // 2

    for y in range(HEIGHT):
        if y < horizon_y:
            sky_ratio = y / max(horizon_y, 1)
            color = (
                int(70 + sky_ratio * 60),
                int(150 + sky_ratio * 60),
                int(220 + sky_ratio * 25),
            )
        else:
            ground_ratio = (y - horizon_y) / max(HEIGHT - horizon_y, 1)
            color = (
                int(92 - ground_ratio * 24),
                int(98 - ground_ratio * 26),
                int(108 - ground_ratio * 30),
            )
        draw.line([(0, y), (WIDTH, y)], fill=color)

    draw.polygon(
        [
            (center_x - road_top_width // 2, horizon_y),
            (center_x + road_top_width // 2, horizon_y),
            (center_x + road_bottom_width // 2, HEIGHT),
            (center_x - road_bottom_width // 2, HEIGHT),
        ],
        fill=(74, 77, 84),
    )

    shoulder_color = (121, 136, 78)
    draw.polygon(
        [(0, HEIGHT), (center_x - road_bottom_width // 2, HEIGHT), (center_x - road_top_width // 2, horizon_y), (0, horizon_y + 40)],
        fill=shoulder_color,
    )
    draw.polygon(
        [(WIDTH, HEIGHT), (center_x + road_bottom_width // 2, HEIGHT), (center_x + road_top_width // 2, horizon_y), (WIDTH, horizon_y + 40)],
        fill=shoulder_color,
    )

    for i in range(10):
        ratio = i / 10
        y1 = int(horizon_y + ratio * (HEIGHT - horizon_y - 30))
        y2 = int(y1 + 14 + ratio * 14)
        line_half_width = max(3, int(8 + ratio * 6))
        draw.rectangle(
            [center_x - line_half_width, y1, center_x + line_half_width, y2],
            fill=(242, 240, 225),
        )


def road_bounds_at_y(y: int) -> tuple[int, int]:
    horizon_y = int(HEIGHT * 0.38)
    center_x = WIDTH // 2
    road_top_width = WIDTH * 0.12
    road_bottom_width = WIDTH * 0.9
    ratio = (y - horizon_y) / max(HEIGHT - horizon_y, 1)
    width_at_y = road_top_width + (road_bottom_width - road_top_width) * max(0.0, min(1.0, ratio))
    left = int(center_x - width_at_y / 2)
    right = int(center_x + width_at_y / 2)
    return left, right


def add_pothole(draw: ImageDraw.ImageDraw, rng: random.Random) -> tuple[int, int, int, int]:
    y = rng.randint(int(HEIGHT * 0.56), int(HEIGHT * 0.9))
    left, right = road_bounds_at_y(y)
    x = rng.randint(left + 35, right - 35)
    w = rng.randint(44, 108)
    h = rng.randint(24, 64)

    bbox = [x - w // 2, y - h // 2, x + w // 2, y + h // 2]
    draw.ellipse(bbox, fill=(28, 28, 30), outline=(14, 14, 16), width=2)

    crack_count = rng.randint(2, 4)
    for _ in range(crack_count):
        start_x = rng.randint(bbox[0], bbox[2])
        start_y = rng.randint(bbox[1], bbox[3])
        end_x = start_x + rng.randint(-18, 18)
        end_y = start_y + rng.randint(-10, 10)
        draw.line([(start_x, start_y), (end_x, end_y)], fill=(60, 60, 65), width=2)

    return bbox[0], bbox[1], bbox[2], bbox[3]


def add_road_texture(draw: ImageDraw.ImageDraw, rng: random.Random) -> None:
    for _ in range(120):
        x = rng.randint(0, WIDTH - 1)
        y = rng.randint(int(HEIGHT * 0.38), HEIGHT - 1)
        shade = rng.randint(78, 112)
        draw.point((x, y), fill=(shade, shade, shade))


def yolo_line(bbox: tuple[int, int, int, int]) -> str:
    x1, y1, x2, y2 = bbox
    x_center = ((x1 + x2) / 2) / WIDTH
    y_center = ((y1 + y2) / 2) / HEIGHT
    width = (x2 - x1) / WIDTH
    height = (y2 - y1) / HEIGHT
    return f"0 {x_center:.6f} {y_center:.6f} {width:.6f} {height:.6f}"


def build_image(index: int) -> None:
    rng = random.Random(SEED + index)
    image = Image.new("RGB", (WIDTH, HEIGHT), (0, 0, 0))
    draw = ImageDraw.Draw(image)

    draw_gradient_road(draw)
    add_road_texture(draw, rng)

    labels: list[str] = []
    pothole_count = rng.randint(1, 3)
    for _ in range(pothole_count):
        bbox = add_pothole(draw, rng)
        labels.append(yolo_line(bbox))

    image = image.filter(ImageFilter.GaussianBlur(radius=0.4))

    image_name = f"sample_pothole_{index:02d}.png"
    label_name = f"sample_pothole_{index:02d}.txt"
    image.save(IMAGE_DIR / image_name)
    image.save(UNLABELED_DIR / image_name)
    (LABEL_DIR / label_name).write_text("\n".join(labels) + "\n", encoding="utf-8")


def main() -> None:
    ensure_dirs()
    for index in range(1, COUNT + 1):
        build_image(index)
    print(f"Generated {COUNT} synthetic labeled pothole images in {IMAGE_DIR}")


if __name__ == "__main__":
    main()
