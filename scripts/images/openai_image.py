"""One call to the OpenAI Images API (gpt-image-2). Needs OPENAI_API_KEY, or a
proxy that injects it. Returns the PNG bytes and the usage the API reports."""

import base64
import json
import os
import time
import urllib.error
import urllib.request

MODEL = os.environ.get('IMAGE_MODEL', 'gpt-image-2')


def generate(prompt: str, size: str, quality: str) -> tuple[bytes, dict]:
    body = json.dumps({'model': MODEL, 'prompt': prompt, 'size': size, 'quality': quality, 'n': 1}).encode()
    request = urllib.request.Request(
        'https://api.openai.com/v1/images/generations', data=body,
        headers={'Authorization': f"Bearer {os.environ.get('OPENAI_API_KEY', 'sk-proxy')}", 'Content-Type': 'application/json'})
    for attempt in range(3):
        try:
            response = json.load(urllib.request.urlopen(request, timeout=400))
            return base64.b64decode(response['data'][0]['b64_json']), response.get('usage', {})
        except urllib.error.HTTPError as error:
            message = error.read().decode()[:600]
            if error.code < 500 and error.code != 429:
                raise RuntimeError(f'{error.code}: {message}') from error
            time.sleep(10 * (attempt + 1))
    raise RuntimeError('image generation failed three times')
