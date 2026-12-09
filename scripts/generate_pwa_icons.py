from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

WEB_DIR = Path(__file__).resolve().parent.parent / "web"


def render_icon(size: int, out_path: Path) -> None:
    scale = size / 512.0
    s = lambda v: int(round(v * scale))

    # Rounded diagonal gradient background (#1e3a8a -> #2563eb)
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    grad = Image.new("RGBA", (size, size))
    px = grad.load()
    c1 = (0x1E, 0x3A, 0x8A)
    c2 = (0x25, 0x63, 0xEB)
    denom = float(2 * max(1, size - 1))
    for y in range(size):
        for x in range(size):
            t = (x + y) / denom
            px[x, y] = (
                int(c1[0] + (c2[0] - c1[0]) * t),
                int(c1[1] + (c2[1] - c1[1]) * t),
                int(c1[2] + (c2[2] - c1[2]) * t),
                255,
            )

    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, size - 1, size - 1], radius=s(112), fill=255)
    img = Image.composite(grad, img, mask)
    draw = ImageDraw.Draw(img)

    # Open book pages (kept inside inner 80% safe zone for maskable icons)
    left_page = [(s(116), s(162)), (s(256), s(178)), (s(256), s(366)), (s(116), s(350))]
    right_page = [(s(256), s(178)), (s(396), s(162)), (s(396), s(350)), (s(256), s(366))]
    draw.polygon(left_page, fill=(255, 255, 255, 245))
    draw.polygon(right_page, fill=(248, 250, 252, 245))
    draw.line([(s(256), s(178)), (s(256), s(366))], fill=(203, 213, 225, 255), width=max(2, s(6)))

    # CEFR level bars on left page
    bars = [
        (206, 84, (0x16, 0xA3, 0x4A, 255)),
        (236, 72, (0x25, 0x63, 0xEB, 255)),
        (266, 80, (0xD9, 0x77, 0x06, 255)),
        (296, 60, (0x7C, 0x3A, 0xED, 255)),
    ]
    for y_pos, width, color in bars:
        draw.rounded_rectangle(
            [s(144), s(y_pos), s(144 + width), s(y_pos + 14)],
            radius=max(2, s(7)),
            fill=color,
        )

    # Bold "NL" badge on right page
    font_size = max(14, s(64))
    font = None
    for candidate in (
        "/System/Library/Fonts/Helvetica.ttc",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    ):
        try:
            font = ImageFont.truetype(candidate, font_size)
            break
        except OSError:
            continue
    if font is None:
        font = ImageFont.load_default()

    bbox = draw.textbbox((0, 0), "NL", font=font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    tx = s(326) - tw // 2 - bbox[0]
    ty = s(248) - th // 2 - bbox[1]
    draw.text((tx, ty), "NL", fill=(0x1E, 0x3A, 0x8A, 255), font=font)

    # Dutch tricolor accent bars
    draw.rounded_rectangle([s(286), s(296), s(366), s(302)], radius=max(1, s(3)), fill=(0xAE, 0x1C, 0x28, 255))
    draw.rounded_rectangle([s(286), s(308), s(366), s(314)], radius=max(1, s(3)), fill=(0x21, 0x46, 0x8B, 255))

    img.save(out_path, "PNG")
    print(f"Saved {out_path} ({size}x{size})")


if __name__ == "__main__":
    render_icon(192, WEB_DIR / "icon-192.png")
    render_icon(512, WEB_DIR / "icon-512.png")
