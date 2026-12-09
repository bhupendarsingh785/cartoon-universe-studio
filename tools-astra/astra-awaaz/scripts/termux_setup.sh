#!/data/data/com.termux/files/usr/bin/bash
# Phone (Termux) par ASTRA Awaaz ka mixing engine chalane ke liye.
# Parler (AI aawaz) phone par nahi chalega — woh GitHub Actions ka kaam hai.
# Phone par: dummy/espeak engine se test, apni recordings, aur poori mixing.
set -e
pkg update -y
pkg install -y python git ffmpeg espeak
# numpy/scipy Termux ke apne packages se (pip se compile nahi hote)
pkg install -y python-numpy python-scipy || {
  echo "python-scipy main repo mein nahi mila, tur-repo try kar raha hoon"
  pkg install -y tur-repo && pkg install -y python-scipy
}
pip install pyyaml pyloudnorm
echo
echo "Ho gaya. Test karo:"
echo "  python -m astra.render stories/kaali_raat_ep1.story --engine dummy --mp3"
echo "Output: output/kaali_raat_ep1.mp3"
