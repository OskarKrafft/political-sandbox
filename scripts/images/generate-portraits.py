"""
Portraits for the fictional cast (owner, December 15, 2026: "Bilder für die
jeweiligen Politiker, so wie im Concept Art").

Asks gpt-image-2 for 3 x 3 contact sheets of studio headshots (nine people
per call keeps light and backdrop identical across the cast and costs a
ninth of single calls), cuts each sheet along its white gaps, writes
public/portraits/<id>.webp (384 px) and registers every file in
lib/game-data/portraits.json, which Portrait.tsx reads.

    python3 scripts/images/generate-portraits.py            # missing ones only
    python3 scripts/images/generate-portraits.py spd-lorenz # redo these ids
    QUALITY=high python3 scripts/images/generate-portraits.py

Raw sheets are kept in playtest-output/portrait-sheets/ (not committed).
Needs Pillow and an OpenAI key (or the cloud proxy that injects one).
"""

import io
import json
import os
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
from cast import CAST  # noqa: E402
from openai_image import generate  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'public' / 'portraits'
SHEETS = ROOT / 'playtest-output' / 'portrait-sheets'
MANIFEST = ROOT / 'lib' / 'game-data' / 'portraits.json'
SOURCE = 'scripts/images/generate-portraits.py'
QUALITY = os.environ.get('QUALITY', 'medium')
SIZE = 384

STYLE = (
    'Photorealistic editorial headshots of fictional German politicians, as in a quality newspaper. '
    'Every tile: one person, head and shoulders, centred, looking near the camera with a calm, composed expression; '
    'the same plain dark slate grey studio backdrop with a faint soft gradient, the same soft key light from the left '
    'and a gentle rim light; natural skin texture, unretouched, muted natural colours. '
    'No text, no names, no logos, no party badges, no flags, no pins.'
)


def prompt_for(ids: list[str]) -> str:
    tiles = '; '.join(f'tile {n + 1}: a {CAST[i][0]}, {CAST[i][1]}, wearing {CAST[i][2]}' for n, i in enumerate(ids))
    return (
        f'A precise 3 by 3 grid of nine square headshot tiles of equal size, separated by thin pure white gaps, '
        f'read left to right, top to bottom. {STYLE} Tiles: {tiles}. Each tile shows a different, clearly distinct person.'
    )


def cells(sheet: Image.Image) -> list[Image.Image]:
    """Cut a 3 x 3 sheet along its white gaps (falls back to thirds)."""
    gray = sheet.convert('L')
    width, height = gray.size

    def bands(length: int, line) -> list[tuple[int, int]]:
        bright = [line(k) for k in range(length)]
        spans, start = [], None
        for k, white in enumerate(bright + [True]):
            if not white and start is None:
                start = k
            elif white and start is not None:
                spans.append((start, k))
                start = None
        spans = [s for s in spans if s[1] - s[0] > length / 6]
        return spans if len(spans) == 3 else [(length * j // 3, length * (j + 1) // 3) for j in range(3)]

    px = gray.load()
    col_white = lambda x: sum(px[x, y] > 235 for y in range(0, height, 4)) > 0.8 * height / 4
    row_white = lambda y: sum(px[x, y] > 235 for x in range(0, width, 4)) > 0.8 * width / 4
    columns, rows = bands(width, col_white), bands(height, row_white)
    out = []
    for top, bottom in rows:
        for left, right in columns:
            inset = 3
            box = (left + inset, top + inset, right - inset, bottom - inset)
            tile = sheet.crop(box)
            side = min(tile.size)
            tile = tile.crop(((tile.width - side) // 2, 0, (tile.width - side) // 2 + side, side))
            out.append(tile.resize((SIZE, SIZE), Image.LANCZOS))
    return out


def run_sheet(number: int, ids: list[str], keep: int) -> tuple[list[str], dict]:
    png, usage = generate(prompt_for(ids), '1024x1024', QUALITY)
    SHEETS.mkdir(parents=True, exist_ok=True)
    (SHEETS / f'sheet-{number:02d}.png').write_bytes(png)
    (SHEETS / f'sheet-{number:02d}.txt').write_text('\n'.join(ids))
    sheet = Image.open(io.BytesIO(png)).convert('RGB')
    for person, tile in zip(ids[:keep], cells(sheet)):
        tile.save(OUT / f'{person}.webp', 'WEBP', quality=82, method=6)
    return ids[:keep], usage


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    wanted = sys.argv[1:] or [i for i in CAST if not (OUT / f'{i}.webp').exists()]
    unknown = [i for i in wanted if i not in CAST]
    if unknown:
        sys.exit(f'unknown ids: {unknown}')
    groups = [wanted[k:k + 9] for k in range(0, len(wanted), 9)]
    # A short last sheet is filled with spare people that are never saved.
    spare = [i for i in CAST if i not in wanted]
    with ThreadPoolExecutor(max_workers=4) as pool:
        jobs = []
        for number, group in enumerate(groups):
            fill = (spare + list(CAST))[: 9 - len(group)]
            jobs.append(pool.submit(run_sheet, number, group + fill, len(group)))
        tokens = 0
        for job in jobs:
            ids, usage = job.result()
            tokens += usage.get('output_tokens', 0)
            print('sheet done:', ', '.join(ids), usage)
    manifest = json.loads(MANIFEST.read_text()) if MANIFEST.exists() else {}
    for person in CAST:
        if (OUT / f'{person}.webp').exists():
            manifest[person] = {'file': f'{person}.webp', 'author': 'KI-generiert (gpt-image-2)', 'license': 'Eigenes Werk', 'source': SOURCE}
    MANIFEST.write_text(json.dumps(dict(sorted(manifest.items())), ensure_ascii=False, indent=2) + '\n')
    print(f'{len(groups)} sheets, {tokens} output tokens, manifest: {len(manifest)} portraits')


if __name__ == '__main__':
    main()
