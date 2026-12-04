import shutil
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

SHOTS = Path(sys.argv[1])
DEST = Path(sys.argv[2])
SINGLE = [
    "aujourdhui.png",
    "messagerie-sombre.png",
    "notes.png",
    "emploi-du-temps.png",
    "vie-scolaire.png",
    "confidentialite.png",
    "parent.png",
    "admin-journal.png",
]


def rounded(image: Image.Image, radius: int) -> Image.Image:
    mask = Image.new("L", image.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, *image.size), radius, fill=255)
    out = image.convert("RGBA")
    out.putalpha(mask)
    return out


def shadow(size: tuple[int, int], radius: int, blur: int, opacity: int) -> Image.Image:
    pad = blur * 3
    layer = Image.new("RGBA", (size[0] + pad * 2, size[1] + pad * 2), (0, 0, 0, 0))
    ImageDraw.Draw(layer).rounded_rectangle(
        (pad, pad, pad + size[0], pad + size[1]), radius, fill=(20, 20, 30, opacity)
    )
    return layer.filter(ImageFilter.GaussianBlur(blur)), pad


def gradient(width: int, height: int) -> Image.Image:
    stops = [(255, 228, 238), (255, 243, 196), (214, 230, 255), (232, 224, 255)]
    base = Image.new("RGB", (width, height))
    pixels = base.load()
    for x in range(width):
        t = x / (width - 1) * (len(stops) - 1)
        index = min(int(t), len(stops) - 2)
        local = t - index
        a, b = stops[index], stops[index + 1]
        color = tuple(round(a[i] + (b[i] - a[i]) * local) for i in range(3))
        for y in range(height):
            pixels[x, y] = color
    glow = Image.new("RGB", (width, height), (255, 255, 255))
    mask = Image.new("L", (width, height), 0)
    ImageDraw.Draw(mask).ellipse((width * 0.15, -height * 0.4, width * 0.85, height * 0.5), fill=120)
    return Image.composite(glow, base, mask.filter(ImageFilter.GaussianBlur(160)))


def place(canvas: Image.Image, image: Image.Image, position: tuple[int, int], radius: int, blur: int = 40) -> None:
    layer, pad = shadow(image.size, radius, blur, 70)
    canvas.alpha_composite(layer, (position[0] - pad, position[1] - pad + blur // 2))
    canvas.alpha_composite(rounded(image, radius), position)


def phone(screen: Image.Image, width: int) -> Image.Image:
    scale = width / screen.width
    shown = screen.resize((width, round(screen.height * scale)), Image.LANCZOS)
    bezel = 14
    body = Image.new("RGBA", (shown.width + bezel * 2, shown.height + bezel * 2), (0, 0, 0, 0))
    ImageDraw.Draw(body).rounded_rectangle((0, 0, *body.size), 64, fill=(17, 17, 20, 255))
    body.alpha_composite(rounded(shown, 52), (bezel, bezel))
    return body


def hero(desktop_name: str, mobile_name: str, output: str) -> None:
    width, height = 2400, 1380
    canvas = gradient(width, height).convert("RGBA")
    desktop = Image.open(SHOTS / desktop_name).convert("RGB")
    desktop = desktop.resize((1880, round(desktop.height * 1880 / desktop.width)), Image.LANCZOS)
    place(canvas, desktop, (110, 110), 26)
    mobile = phone(Image.open(SHOTS / mobile_name).convert("RGB"), 470)
    layer, pad = shadow(mobile.size, 64, 50, 90)
    x, y = width - mobile.width - 110, height - mobile.height - 40
    canvas.alpha_composite(layer, (x - pad, y - pad + 25))
    canvas.alpha_composite(mobile, (x, y))
    canvas.convert("RGB").save(DEST / output, optimize=True, quality=90)


def pair(left_name: str, right_name: str, output: str) -> None:
    left = Image.open(SHOTS / left_name).convert("RGB")
    right = Image.open(SHOTS / right_name).convert("RGB")
    target = 1400
    left = left.resize((target, round(left.height * target / left.width)), Image.LANCZOS)
    right = right.resize((target, round(right.height * target / right.width)), Image.LANCZOS)
    width = target * 2 + 240
    height = max(left.height, right.height) + 200
    canvas = gradient(width, height).convert("RGBA")
    place(canvas, left, (80, 100), 22, 30)
    place(canvas, right, (target + 160, 100), 22, 30)
    canvas.convert("RGB").save(DEST / output, optimize=True, quality=90)


def phones(names: list[str], output: str) -> None:
    bodies = [phone(Image.open(SHOTS / name).convert("RGB"), 420) for name in names]
    gap = 90
    width = sum(body.width for body in bodies) + gap * (len(bodies) + 1)
    height = max(body.height for body in bodies) + 200
    canvas = gradient(width, height).convert("RGBA")
    x = gap
    for body in bodies:
        layer, pad = shadow(body.size, 64, 40, 80)
        canvas.alpha_composite(layer, (x - pad, 100 - pad + 20))
        canvas.alpha_composite(body, (x, 100))
        x += body.width + gap
    canvas.convert("RGB").save(DEST / output, optimize=True, quality=90)


DEST.mkdir(parents=True, exist_ok=True)
for name in SINGLE:
    shutil.copyfile(SHOTS / name, DEST / name)
hero("messagerie.png", "mobile-aujourdhui.png", "apercu.jpg")
pair("landing.png", "landing-sombre.png", "landing-clair-sombre.jpg")
phones(["mobile-aujourdhui.png", "mobile-conversation.png", "mobile-notes.png"], "mobile.jpg")
print("ok")
