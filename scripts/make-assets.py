#!/usr/bin/env python3
"""Render Updrift brand assets (logo, README banner, social preview).

Pure Pillow, no other dependencies:  python3 scripts/make-assets.py
Style: AMOLED black + deep purple, radar arcs + upward drift arrow.
"""
import math
import os
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = os.path.join(os.path.dirname(__file__), "..", "assets")
os.makedirs(ROOT, exist_ok=True)

BLACK = (3, 2, 8)
PURPLE = (139, 92, 246)
VIOLET = (109, 40, 217)
CYAN = (103, 232, 249)
WHITE = (245, 243, 255)
MUTED = (167, 159, 199)
CARD = (18, 13, 36)
BORDER = (76, 56, 140)

FONT_DIRS = ["/usr/share/fonts/truetype/dejavu", "/usr/share/fonts/truetype/liberation"]


def font(size, bold=True, mono=False):
    names = (
        ["DejaVuSansMono-Bold.ttf", "LiberationMono-Bold.ttf"]
        if mono
        else (["DejaVuSans-Bold.ttf", "LiberationSans-Bold.ttf"] if bold
              else ["DejaVuSans.ttf", "LiberationSans-Regular.ttf"])
    )
    for d in FONT_DIRS:
        for n in names:
            p = os.path.join(d, n)
            if os.path.exists(p):
                return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def gradient(w, h):
    img = Image.new("RGB", (w, h), BLACK)
    px = img.load()
    for y in range(h):
        for x in range(0, w, 4):
            t = (x / w) * 0.55 + (y / h) * 0.45
            glow = max(0.0, 1.0 - math.hypot(x - w * 0.78, y - h * 0.25) / (w * 0.75))
            r = int(BLACK[0] + 38 * t + 52 * glow)
            g = int(BLACK[1] + 14 * t + 20 * glow)
            b = int(BLACK[2] + 78 * t + 105 * glow)
            for dx in range(4):
                if x + dx < w:
                    px[x + dx, y] = (r, g, b)
    return img


def dot_grid(draw, w, h, step=34):
    for x in range(step, w, step):
        for y in range(step, h, step):
            draw.ellipse([x - 1, y - 1, x + 1, y + 1], fill=(58, 44, 105))


def draw_mark(draw, cx, cy, r, width=None):
    """Updrift mark v2: an isometric dependency package (cube) with a white
    drift arrow breaking out of its top face, plus a cyan signal dot.
    Centered at (cx, cy), radius r."""
    # cube faces
    top = [(cx, cy - r * 0.72), (cx + r * 0.8, cy - r * 0.34),
           (cx, cy + r * 0.04), (cx - r * 0.8, cy - r * 0.34)]
    left = [(cx - r * 0.8, cy - r * 0.34), (cx, cy + r * 0.04),
            (cx, cy + r * 0.8), (cx - r * 0.8, cy + r * 0.42)]
    right = [(cx + r * 0.8, cy - r * 0.34), (cx, cy + r * 0.04),
             (cx, cy + r * 0.8), (cx + r * 0.8, cy + r * 0.42)]
    draw.polygon(left, fill=(76, 29, 149))
    draw.polygon(right, fill=(109, 40, 217))
    draw.polygon(top, fill=(167, 139, 250))
    edge = max(2, int(r * 0.035))
    for face in (top, left, right):
        draw.line(face + [face[0]], fill=(196, 181, 253), width=edge, joint="curve")
    # package seam on the top face
    draw.line([cx, cy - r * 0.72, cx, cy + r * 0.04], fill=(124, 58, 237), width=edge)
    # drift arrow breaking out of the package
    width = width or max(4, int(r * 0.11))
    x0, y0 = cx - r * 0.34, cy + r * 0.5
    x1, y1 = cx + r * 0.98, cy - r * 0.98
    draw.line([x0, y0, x1, y1], fill=WHITE, width=width)
    ah = r * 0.4
    draw.polygon([(x1, y1), (x1 - ah, y1 + ah * 0.16), (x1 - ah * 0.16, y1 + ah)], fill=WHITE)
    # signal dot at the arrow's origin
    d = r * 0.13
    draw.ellipse([x0 - d, y0 - d, x0 + d, y0 + d], fill=CYAN, outline=WHITE, width=max(2, edge))


def pill(draw, x, y, text, fnt):
    tw = draw.textlength(text, font=fnt)
    pad_x, h = 16, int(fnt.size * 1.9)
    draw.rounded_rectangle([x, y, x + tw + pad_x * 2, y + h], radius=h // 2,
                           fill=(24, 16, 52), outline=BORDER, width=2)
    draw.text((x + pad_x, y + h / 2), text, font=fnt, fill=MUTED, anchor="lm")
    return x + tw + pad_x * 2 + 12


def report_card(draw, x, y, w):
    rows = [
        ("HIGH", (248, 113, 113), "express 5.0 — breaking changes", "src/index.js"),
        ("HIGH", (248, 113, 113), "react 19 — removed APIs", "src/app.tsx"),
        ("MED", (251, 191, 36), "vite — deprecation notice", "vite.config.ts"),
    ]
    h = 64 + len(rows) * 62 + 18
    draw.rounded_rectangle([x, y, x + w, y + h], radius=18, fill=CARD, outline=BORDER, width=2)
    draw.text((x + 24, y + 32), "UPDRIFT REPORT", font=font(19, mono=True), fill=MUTED, anchor="lm")
    for i, (sev, color, title, where) in enumerate(rows):
        ry = y + 64 + i * 62
        draw.rounded_rectangle([x + 24, ry, x + 96, ry + 34], radius=8, fill=(34, 22, 70))
        draw.text((x + 60, ry + 17), sev, font=font(17, mono=True), fill=color, anchor="mm")
        draw.text((x + 114, ry + 6), title, font=font(21), fill=WHITE)
        draw.text((x + 114, ry + 32), where, font=font(17, mono=True), fill=MUTED)
    return h


def banner(w=1600, h=520, name="banner.png", card=True):
    img = gradient(w, h)
    draw = ImageDraw.Draw(img)
    dot_grid(draw, w, h)
    draw_mark(draw, 150, 196, 88)
    draw.text((282, 104), "Updrift", font=font(96), fill=WHITE)
    draw.text((288, 228), "Know when upstream", font=font(38, bold=False), fill=CYAN)
    draw.text((288, 274), "breaks you.", font=font(38, bold=False), fill=CYAN)
    draw.text((288, 334), "Dependency changelog radar for maintainers,",
              font=font(24, bold=False), fill=MUTED)
    draw.text((288, 366), "powered by Exa search.", font=font(24, bold=False), fill=MUTED)
    x = 288
    for label in ["GitHub Action", "CLI", "BYOK", "MIT"]:
        x = pill(draw, x, 420, label, font(21))
    if card:
        report_card(draw, w - 640, 118, 560)
    img.save(os.path.join(ROOT, name))
    print(name, img.size)


def social():
    w, h = 1280, 640
    img = gradient(w, h)
    draw = ImageDraw.Draw(img)
    dot_grid(draw, w, h)
    draw_mark(draw, 190, 250, 110)
    draw.text((350, 168), "Updrift", font=font(118), fill=WHITE)
    draw.text((358, 316), "Know when upstream breaks you.", font=font(42, bold=False), fill=CYAN)
    draw.text((358, 380), "Breaking changes, deprecations & security",
              font=font(29, bold=False), fill=MUTED)
    draw.text((358, 420), "notices in your dependencies — flagged with",
              font=font(29, bold=False), fill=MUTED)
    draw.text((358, 460), "sources, mapped to your files.",
              font=font(29, bold=False), fill=MUTED)
    x = 358
    for label in ["GitHub Action", "CLI", "Powered by Exa", "MIT"]:
        x = pill(draw, x, 492, label, font(23))
    img.save(os.path.join(ROOT, "social-preview.png"))
    print("social-preview.png", img.size)


def logo(size=512):
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    bg = gradient(size, size).convert("RGBA")
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, size, size], radius=int(size * 0.22), fill=255)
    img.paste(bg, (0, 0), mask)
    draw = ImageDraw.Draw(img)
    draw.rounded_rectangle([3, 3, size - 3, size - 3], radius=int(size * 0.22), outline=BORDER, width=5)
    draw_mark(draw, size / 2, size / 2, size * 0.33)
    img.save(os.path.join(ROOT, "logo.png"))
    print("logo.png", img.size)


def window(w, h, title):
    img = gradient(w, h)
    draw = ImageDraw.Draw(img)
    dot_grid(draw, w, h)
    draw.rounded_rectangle([28, 28, w - 28, h - 28], radius=22, fill=(10, 7, 24), outline=BORDER, width=2)
    for i, c in enumerate([(248, 113, 113), (251, 191, 36), (52, 211, 153)]):
        draw.ellipse([56 + i * 34, 52, 72 + i * 34, 68], fill=c)
    draw.text((w / 2, 60), title, font=font(21, mono=True), fill=MUTED, anchor="mm")
    draw.line([28, 88, w - 28, 88], fill=BORDER, width=2)
    return img, draw


def lines(draw, x, y, rows, size=25, gap=40):
    for text, color in rows:
        draw.text((x, y), text, font=font(size, mono=True), fill=color)
        y += gap
    return y


def snapshots():
    W, H = 1240, 780
    # 1. CLI terminal
    img, d = window(W, H, "terminal — updrift scan")
    lines(d, 64, 128, [
        ("$ EXA_API_KEY=… updrift scan --path . --days 30", CYAN),
        ("", WHITE),
        ("Checked 25 of 31 dependencies · last 30 days", MUTED),
        ("Found 3 finding(s) worth a look", WHITE),
        ("", WHITE),
        ("express ^4.19.0        used in src/index.js", PURPLE),
        ("  HIGH 100/100  Express 5.0 breaking changes", (248, 113, 113)),
        ("  signals: breaking change, deprecation, migration", MUTED),
        ("", WHITE),
        ("react ^18.3.0          used in src/app.tsx", PURPLE),
        ("  HIGH 100/100  React 19 removed APIs", (248, 113, 113)),
        ("  signals: removal, deprecation, changelog", MUTED),
        ("", WHITE),
        ("vite ^5.0.0            used in vite.config.ts", PURPLE),
        ("  MED   58/100  deprecation notice", (251, 191, 36)),
    ])
    img.save(os.path.join(ROOT, "snapshot-cli.png")); print("snapshot-cli.png")

    # 2. GitHub Action job summary
    img, d = window(W, H, "GitHub Actions — job summary")
    draw_mark(d, 118, 168, 46)
    d.text((190, 138), "Updrift report", font=font(42), fill=WHITE)
    d.text((192, 196), "Checked 25 dependencies · 3 findings · 2 high", font=font(24, bold=False), fill=MUTED)
    report_card(d, 64, 262, W - 128)
    d.text((64, 640), "uses: expgg/updrift@v1   ·   schedule: weekly   ·   BYOK", font=font(23, mono=True), fill=CYAN)
    img.save(os.path.join(ROOT, "snapshot-action.png")); print("snapshot-action.png")

    # 3. Auto-created issue
    img, d = window(W, H, "GitHub issue — auto-created by Updrift")
    d.text((64, 124), "Updrift: 3 upstream change(s) to review (2 high)", font=font(33), fill=WHITE)
    x = pill(d, 64, 182, "updrift", font(21))
    pill(d, x, 182, "dependencies", font(21))
    lines(d, 64, 268, [
        ("express ^4.19.0 — used in src/index.js", PURPLE),
        ("HIGH · Express 5.0 release notes: breaking changes", (248, 113, 113)),
        ("> removes deprecated app.del, changes path syntax…", MUTED),
        ("", WHITE),
        ("react ^18.3.0 — used in src/app.tsx", PURPLE),
        ("HIGH · React 19 upgrade guide: removed APIs", (248, 113, 113)),
        ("> string refs and legacy context removed…", MUTED),
        ("", WHITE),
        ("Every finding links its upstream source.", CYAN),
    ], size=26, gap=44)
    img.save(os.path.join(ROOT, "snapshot-issue.png")); print("snapshot-issue.png")

    # 4. Workflow setup
    img, d = window(W, H, ".github/workflows/updrift.yml")
    lines(d, 64, 128, [
        ("name: Updrift", WHITE),
        ("on:", WHITE),
        ('  schedule: [{ cron: "0 9 * * 1" }]  # Mondays', MUTED),
        ("  workflow_dispatch:", WHITE),
        ("", WHITE),
        ("permissions: { contents: read, issues: write }", MUTED),
        ("", WHITE),
        ("jobs:", WHITE),
        ("  updrift:", WHITE),
        ("    runs-on: ubuntu-latest", WHITE),
        ("    steps:", WHITE),
        ("      - uses: actions/checkout@v4", CYAN),
        ("      - uses: expgg/updrift@v1", CYAN),
        ("        with:", WHITE),
        ("          exa-api-key: ${{ secrets.EXA_API_KEY }}", PURPLE),
        ('          create-issue: "true"', PURPLE),
    ], size=26, gap=38)
    img.save(os.path.join(ROOT, "snapshot-workflow.png")); print("snapshot-workflow.png")


if __name__ == "__main__":
    logo()
    banner()
    social()
    snapshots()
