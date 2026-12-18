"""Build the portable preview and validate the installable shell."""
import base64
from pathlib import Path
root = Path(__file__).resolve().parent
source = (root / 'drape.html').read_text()
source = source.replace('assets/moda.svg', 'data:image/svg+xml;base64,' + base64.b64encode((root / 'assets/moda.svg').read_bytes()).decode())
for name in ('campaign', 'collection', 'dresses', 'extras'):
    path = f'assets/{name}.webp'
    source = source.replace(path, 'data:image/webp;base64,' + base64.b64encode((root / path).read_bytes()).decode())
source = source.replace('</body>', '<script>\n' + (root / "web/backup.js").read_text() + '</script></body>')
(root / 'preview.html').write_text(source)

# Keep the file preview independent of HTTP and mobile build environments.
if __name__ == '__main__':
    from server import build_shell
    build_shell()
