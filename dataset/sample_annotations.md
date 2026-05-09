# Sample Annotation Guide

Use a bounding box tightly around the pothole surface damage.

Good annotations:

- cover the visible pothole only
- include irregular broken edges if they are part of the pothole
- avoid too much clean road around the object

Avoid:

- boxing the entire road
- boxing shadows that are not potholes
- merging separate potholes into one very large box unless they are actually connected

## Suggested dataset targets

- Minimum 300 labeled pothole images for a basic prototype
- Better results at 1000+ labeled images
- Include 15% to 25% validation images

## Recommended diversity

- dry roads
- wet roads
- bright sunlight
- evening or low light
- rural roads
- city roads
- asphalt and concrete surfaces
- close and far potholes
