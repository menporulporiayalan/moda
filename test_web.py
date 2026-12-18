import json
import struct
import unittest
from server import build_shell, ROOT


class WebTests(unittest.TestCase):
    def test_install_assets(self):
        files = build_shell()
        manifest = json.loads(files['/manifest.webmanifest'][0])
        self.assertEqual(files['/'], files['/preview.html'])
        self.assertIn(b'navigator.serviceWorker.register', files['/'][0])
        self.assertNotIn(b'navigator.serviceWorker.register', (ROOT / 'preview.html').read_bytes())
        self.assertNotIn(b'__VERSION__', files['/sw.js'][0])
        for icon in manifest['icons']:
            content, mime = files['/' + icon['src']]
            self.assertEqual(mime, icon['type'])
            self.assertEqual('%dx%d' % struct.unpack('>II', content[16:24]), icon['sizes'])
