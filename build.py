"""Build the portable preview with both WebP files embedded."""
import base64
from pathlib import Path
root = Path(__file__).resolve().parent
source = (root / 'drape.html').read_text()
source = source.replace('assets/moda.svg', 'data:image/svg+xml;base64,' + base64.b64encode((root / 'assets/moda.svg').read_bytes()).decode())
for name in ('campaign', 'collection', 'dresses', 'extras'):
    path = f'assets/{name}.webp'
    source = source.replace(path, 'data:image/webp;base64,' + base64.b64encode((root / path).read_bytes()).decode())
(root / 'preview.html').write_text(source)
