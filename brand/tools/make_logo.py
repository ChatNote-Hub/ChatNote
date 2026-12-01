import sys
from pathlib import Path

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

NAVY = "#16213a"
ACCENT = "#3e6fa6"
ACCENT_LIGHT = "#6e9fd6"
PAPER = "#f3f1ea"
CREAM = "#faf8f3"

BUBBLE = (
    "M30 14 H64 L88 38 V56 A16 16 0 0 1 72 72 H48 L31 87 "
    "A2 2 0 0 1 28 85.5 L30 72 A16 16 0 0 1 14 56 V30 A16 16 0 0 1 30 14 Z"
)
FLAP = "M64 14 V32 A6 6 0 0 0 70 38 H88 Z"
LINE_1 = (26, 37, 54)
LINE_2 = (26, 51, 44)
LINE_WIDTH = 7


def mark_group(bubble: str, flap: str, lines: str) -> str:
    strokes = "".join(
        f'<line x1="{x1}" y1="{y}" x2="{x2}" y2="{y}" stroke="{lines}" stroke-width="{LINE_WIDTH}" stroke-linecap="round"/>'
        for x1, y, x2 in (LINE_1, LINE_2)
    )
    return f'<path d="{BUBBLE}" fill="{bubble}"/><path d="{flap and FLAP}" fill="{flap}"/>{strokes}'


def svg(width: float, height: float, body: str, background: str | None = None, title: str = "ChatNote") -> str:
    back = f'<rect width="{width}" height="{height}" fill="{background}"/>' if background else ""
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width:g} {height:g}" '
        f'width="{width:g}" height="{height:g}" role="img" aria-label="{title}">'
        f"<title>{title}</title>{back}{body}</svg>\n"
    )


def word_paths(font_path: Path, parts: list[tuple[str, str]], size: float) -> tuple[str, float, float]:
    font = TTFont(font_path)
    glyph_set = font.getGlyphSet()
    cmap = font.getBestCmap()
    scale = size / font["head"].unitsPerEm
    x = 0.0
    paths = []
    top, bottom = 0.0, 0.0
    for text, color in parts:
        commands = []
        for char in text:
            name = cmap[ord(char)]
            glyph = glyph_set[name]
            pen = SVGPathPen(glyph_set, lambda value: f"{value:.2f}")
            glyph.draw(TransformPen(pen, (scale, 0, 0, -scale, x, 0)))
            commands.append(pen.getCommands())
            bounds = BoundsPen(glyph_set)
            glyph.draw(bounds)
            if bounds.bounds:
                top = max(top, bounds.bounds[3] * scale)
                bottom = min(bottom, bounds.bounds[1] * scale)
            x += glyph.width * scale
        paths.append(f'<path d="{" ".join(commands)}" fill="{color}"/>')
    return "".join(paths), x, top


def main() -> None:
    out = Path(sys.argv[1])
    font_path = Path(sys.argv[2])
    out.mkdir(parents=True, exist_ok=True)

    light_mark = mark_group(NAVY, ACCENT, PAPER)
    dark_mark = mark_group(PAPER, ACCENT_LIGHT, NAVY)
    (out / "chatnote-mark.svg").write_text(svg(100, 100, light_mark, title="ChatNote"), encoding="utf-8")
    (out / "chatnote-mark-dark.svg").write_text(svg(100, 100, dark_mark, title="ChatNote"), encoding="utf-8")

    icon_body = (
        f'<rect width="100" height="100" rx="22" fill="{NAVY}"/>'
        f'<g transform="translate(9 8) scale(0.82)">{mark_group(PAPER, ACCENT_LIGHT, ACCENT)}</g>'
    )
    (out / "chatnote-icon.svg").write_text(svg(100, 100, icon_body), encoding="utf-8")
    maskable_body = (
        f'<rect width="100" height="100" fill="{NAVY}"/>'
        f'<g transform="translate(19 18) scale(0.62)">{mark_group(PAPER, ACCENT_LIGHT, ACCENT)}</g>'
    )
    (out / "chatnote-icon-maskable.svg").write_text(svg(100, 100, maskable_body), encoding="utf-8")
    cuts = "".join(
        f'<line x1="{x1}" y1="{y}" x2="{x2}" y2="{y}" stroke="#000" stroke-width="{LINE_WIDTH}" stroke-linecap="round"/>'
        for x1, y, x2 in (LINE_1, LINE_2)
    )
    badge_body = (
        '<defs><mask id="cut"><rect width="100" height="100" fill="#fff"/>'
        f'<path d="{FLAP}" fill="none" stroke="#000" stroke-width="5"/>{cuts}</mask></defs>'
        f'<g mask="url(#cut)" transform="translate(3 2) scale(0.94)"><path d="{BUBBLE}" fill="#fff"/>'
        f'<path d="{FLAP}" fill="#fff"/></g>'
    )
    (out / "chatnote-badge.svg").write_text(svg(100, 100, badge_body), encoding="utf-8")

    size = 64
    for variant, chat_color, note_color, bubble, flap, lines in (
        ("", NAVY, ACCENT, NAVY, ACCENT, PAPER),
        ("-dark", PAPER, ACCENT_LIGHT, PAPER, ACCENT_LIGHT, NAVY),
    ):
        words, width, cap = word_paths(font_path, [("Chat", chat_color), ("Note", note_color)], size)
        gap = 22
        height = 100
        baseline = 43 + cap / 2
        body = (
            mark_group(bubble, flap, lines)
            + f'<g transform="translate({100 + gap} {baseline:.2f})">{words}</g>'
        )
        total = 100 + gap + width + 4
        (out / f"chatnote-logo{variant}.svg").write_text(svg(round(total, 1), height, body), encoding="utf-8")
    print(sorted(path.name for path in out.glob("*.svg")))


if __name__ == "__main__":
    main()
