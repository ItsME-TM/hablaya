"""Draws HablaYa's iPhone launch images from the speech-bubble mark in the app icon.

Run from the repo root:  python3 scripts/generate-splash-images.py   (needs Pillow)

Each image shows the white bubble alone on coral, at the same size and spot as the first frame of the
animated intro (src/components/SplashScreen.tsx), so the hand-off from iOS to the app is seamless.
Keep SPLASH_DEVICES in sync with src/lib/splashDevices.ts.
"""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "splash"

BG = (226, 96, 79)  # #e2604f, the brand coral (theme colour)
WHITE = (255, 255, 255)
MARK_CSS_W = 128  # the intro's bubble box width in CSS px (viewBox 336 x 344 units)
SS = 4  # supersampling for smooth edges

# (CSS width, CSS height, pixel ratio, status bar height in CSS px) for every iPhone shape since the SE.
# The app uses statusBarStyle "default", so iOS puts the page below the status bar and the intro's
# centre sits half a status bar lower than the screen's centre. Bar heights are close estimates.
SPLASH_DEVICES = [
    (440, 956, 3, 62),  # 16 Pro Max, 17 Pro Max
    (420, 912, 3, 62),  # Air
    (402, 874, 3, 62),  # 16 Pro, 17, 17 Pro
    (430, 932, 3, 59),  # 14 Pro Max, 15 Plus / Pro Max, 16 Plus
    (393, 852, 3, 59),  # 14 Pro, 15, 15 Pro, 16
    (428, 926, 3, 47),  # 12 / 13 Pro Max, 14 Plus
    (390, 844, 3, 47),  # 12, 13, 14, 16e
    (375, 812, 3, 44),  # X, XS, 11 Pro, 12 / 13 mini
    (414, 896, 3, 44),  # XS Max, 11 Pro Max
    (414, 896, 2, 48),  # XR, 11
    (414, 736, 3, 20),  # 6 / 7 / 8 Plus
    (375, 667, 2, 20),  # 6 / 7 / 8, SE 2nd and 3rd gen
    (320, 568, 2, 20),  # SE 1st gen
]


def draw_bubble(draw: ImageDraw.ImageDraw, cx: float, cy: float, unit: float) -> None:
    """The bubble from the icon, in a 336 x 344 box centred on (cx, cy): body 336 x 284, radius 60, tail lower left."""
    left, top = cx - 168 * unit, cy - 172 * unit
    draw.rounded_rectangle([left, top, left + 336 * unit, top + 284 * unit], radius=60 * unit, fill=WHITE)
    tail = [(72, 270), (62, 342), (137, 284), (137, 270)]
    draw.polygon([(left + x * unit, top + y * unit) for x, y in tail], fill=WHITE)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for w, h, dpr, bar in SPLASH_DEVICES:
        pw, ph = w * dpr, h * dpr
        big = Image.new("RGB", (pw * SS, ph * SS), BG)
        unit = MARK_CSS_W / 336 * dpr * SS
        cx = pw * SS / 2
        cy = (h + bar) / 2 * dpr * SS
        draw_bubble(ImageDraw.Draw(big), cx, cy, unit)
        big.resize((pw, ph), Image.LANCZOS).save(OUT / f"launch-{pw}x{ph}.png", optimize=True)


if __name__ == "__main__":
    main()
