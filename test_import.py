import unittest
from unittest.mock import patch
import server

class ImportTests(unittest.TestCase):
    def test_product(self):
        url='https://www.ajio.com/sample'
        page=b'<script type="application/ld+json">{"@graph":[{"@type":"Product","name":"Dress","brand":{"name":"Sample"},"color":"Purple","offers":[{"price":"1999","priceCurrency":"INR"}],"image":["/sample.jpg"]}]}</script>'
        with patch.object(server,'download',side_effect=[(url,'text/html',page),(url,'image/jpeg',b'test')]):
            self.assertEqual(server.product(url),dict(name='Dress',brand='Sample',colour='Purple',price='INR 1999',src='data:image/jpeg;base64,dGVzdA=='))
    def test_meta(self):
        data=server.parse('<meta property="og:title" content="Silk &amp; Lace"><meta property="product:price:amount" content="550">')
        self.assertEqual(data['name'],'Silk & Lace')
        self.assertEqual(data['price'],'550')
    def test_invalid(self):
        for url in ('http://ajio.com','https://amazon.in.example.org','https://localhost'):
            with self.assertRaises(ValueError):
                server.download(url)
