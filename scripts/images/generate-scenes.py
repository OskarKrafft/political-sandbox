"""
Scene images for the game's screens (owner, December 15, 2026: "auch mit den
Szenen und den Bildern ... so wie im Concept Art, sehr engaging").

Writes public/scenes/<key>.jpg (1536 x 1024) with gpt-image-2. The keys, alt
texts and credits live in lib/game-data/scenes.ts; keep both lists in step.

    python3 scripts/images/generate-scenes.py              # missing ones only
    python3 scripts/images/generate-scenes.py wahlabend    # redo these keys
    QUALITY=high python3 scripts/images/generate-scenes.py

Needs Pillow and an OpenAI key (or the cloud proxy that injects one).
"""

import io
import os
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
from openai_image import generate  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'public' / 'scenes'
QUALITY = os.environ.get('QUALITY', 'medium')

STYLE = (
    'Realistic documentary press photograph, Germany, natural muted colours, soft light, editorial photo agency style, '
    'unretouched, calm and dignified, a quiet darker area where text can sit; '
    'any people are anonymous: seen from behind, at a distance or softly out of focus, never a recognisable public figure; '
    'no text, no readable signs, no logos, no party emblems, no eagle, no flags with symbols'
)

# Rooms full of people show the country as it is (owner, December 23, 2026: "ein bisschen mehr Diversität").
CROWD = (
    ' The people are visibly mixed, as in a large German city today: women and men in equal numbers, from their twenties to their seventies, '
    'white, Black, Asian and Middle Eastern Germans side by side, different hair and builds; ordinary and unposed'
)

SCENES = {
    'bundestag-plenum': 'The plenary chamber of the German Bundestag in Berlin from the visitors gallery: wide semicircle of blue-violet seats, members of parliament seated and out of focus, a speaker at the lectern seen small and from far away, daylight from the glass dome above',
    'bundesrat': 'The plenary hall of the German Bundesrat in Berlin: rows of light wooden desks grouped by state delegations, tall windows with daylight, a few delegates seen from behind raising their hands in a vote',
    'kabinett': 'A German federal cabinet meeting room: a long oval light wooden table with leather chairs, water glasses and folders, ministers seated and seen from behind or out of focus, large windows onto the Berlin government quarter, morning light. Half of the ministers are women; among them a Black man, an Asian woman and people from their thirties to their sixties',
    'wahlabend': 'Election night at a German party headquarters: a crowded hall of supporters seen from behind, faces lit by a large screen with an abstract bar chart of results in soft colours, evening, tense anticipation. One woman wears a headscarf.' + CROWD,
    'koalitionsverhandlung': 'Coalition negotiations late at night in Berlin: a conference table covered in papers, coffee cups and laptops, two delegations sitting opposite each other seen from the side and out of focus, warm lamp light, windows dark outside. Each delegation is mixed: women and men in equal numbers, one Black woman, one man of South Asian descent, one older man, one young woman',
    'pressekonferenz': 'A press conference in Berlin: in the foreground rows of journalists and photographers seen from behind holding cameras and microphones, at the front a lectern with microphones and a plain grey wall, the speaker small and out of focus.' + CROWD,
    'wohnungsbau': 'A large new social housing construction site in a German city: cranes over half-finished apartment blocks with scaffolding, workers in hard hats seen from a distance, older residential buildings around, morning light',
    'klima': 'Wind turbines and a solar park on farmland in northern Germany, a village with a church tower in the distance, wide sky with moving clouds, soft late-afternoon light',
    'wirtschaft': 'A modern German industrial factory hall: robotic arms and workers in work clothes on an assembly line for heat pumps, seen from a gallery, clean daylight from skylights',
    'sozialpolitik': 'A German citizens\' advice office (Bürgeramt) waiting area: people of different ages waiting on chairs seen from behind and out of focus, a counter in the background, a mother with a stroller, a pensioner with a cane, a man in a wheelchair at the counter, a woman with a headscarf, natural daylight.' + CROWD,
    'sicherheit': 'German federal police officers on patrol at a large railway station concourse in the evening, seen from behind and at a distance, travellers walking past, calm and orderly, warm station lights',
    'europa': 'The European Parliament plenary chamber in Brussels from above: the large hemicycle with blue seats, members out of focus, interpreters\' booths in the background, daylight',
    'landtag': 'The plenary chamber of a German state parliament (Landtag): a modern hall with wooden panelling and rows of seats, a few members seated and out of focus, a speaker at the lectern seen from far away, daylight through high windows',
    'parteizentrale': 'Inside a German party headquarters in Berlin at night: an open-plan office with staff at desks and monitors seen from behind, a whiteboard with blurred notes, a glass meeting room, city lights outside the windows',
    # The party conference is an event screen of its own (`ConferenceScreen`).
    'events/parteitag': 'A German party conference in a bright convention hall: hundreds of delegates at long rows of tables seen from behind, many holding up plain red voting cards, papers and water bottles on the tables, far away a stage with a lectern and a long table in front of a plain light grey wall with one thin red line. One delegate sits in a wheelchair.' + CROWD,
}


def path_of(key: str) -> Path:
    """`events/…` keys lie beside the scenes, under `public/events/`."""
    return (OUT.parent if '/' in key else OUT) / f'{key}.jpg'


def run(key: str) -> tuple[str, dict]:
    png, usage = generate(f'{SCENES[key]}. {STYLE}.', '1536x1024', QUALITY)
    Image.open(io.BytesIO(png)).convert('RGB').save(path_of(key), 'JPEG', quality=80, optimize=True, progressive=True)
    return key, usage


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    wanted = sys.argv[1:] or [k for k in SCENES if not path_of(k).exists()]
    unknown = [k for k in wanted if k not in SCENES]
    if unknown:
        sys.exit(f'unknown keys: {unknown}')
    tokens = 0
    with ThreadPoolExecutor(max_workers=5) as pool:
        for key, usage in pool.map(run, wanted):
            tokens += usage.get('output_tokens', 0)
            print(key, usage.get('output_tokens'))
    print(f'{len(wanted)} scenes, {tokens} output tokens')


if __name__ == '__main__':
    main()
