#!/usr/bin/env bash
# Shrinks a Hi3D GLB (about 2 million triangles and 8192 px textures, ~46 MB) for the web, the same
# way as every model in app/public/models: 58,000 to 59,000 triangles, 1024 px WebP textures and
# meshopt compression (0.3 to 0.46 MB). Uses glTF-Transform through npx: free, nothing to install.
#   tools/shrink-hi3d.sh inbox/hi3d/ikea-billy/hi3d-model.glb app/public/models/ikea-billy-hi3d.glb
# --simplify-ratio and --simplify-error are both set: the defaults stop far short of 58,000 triangles.
set -euo pipefail
npx -y @gltf-transform/cli@4 optimize "$1" "$2" --compress meshopt --texture-compress webp --texture-size 1024 \
  --simplify-ratio 0.03 --simplify-error 0.002 --flatten false --join false
