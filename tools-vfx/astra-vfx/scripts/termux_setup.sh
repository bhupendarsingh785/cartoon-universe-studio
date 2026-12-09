#!/data/data/com.termux/files/usr/bin/bash
# Phone (Termux) par ASTRA VFX. Ek baar chalao:  bash scripts/termux_setup.sh
set -e
pkg update -y
pkg install -y python ffmpeg git
# numpy/scipy/pillow Termux ke apne packages se (pip se compile nahi karna padta)
pkg install -y tur-repo || true
pkg install -y python-numpy python-scipy python-pillow
pip install pyyaml pyloudnorm
# OpenCV (tracking ke liye) — Termux mein mile to:
pkg install -y opencv-python 2>/dev/null || echo "OpenCV nahi mila: sab effects chalenge, bas face/point tracking nahi"
# onnxruntime (AI matte) phone par aksar nahi milta — green screen (chroma) bina iske chalta hai.
pip install onnxruntime 2>/dev/null || echo "onnxruntime nahi: AI matte GitHub Actions par chalao, phone par chroma use karo"
python -c "import numpy, scipy, PIL, yaml; print('ASTRA VFX: taiyaar')"
echo "Jaanch:  python -m vfx.render shots/comedy_scene.yaml --preview 4 --scale 0.5"
