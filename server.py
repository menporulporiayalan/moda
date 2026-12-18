"""Run python3 server.py and open http://127.0.0.1:8765/"""
import base64
import hashlib
import http.client
import json
from html.parser import HTMLParser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit, urljoin

STORES = 'ajio.com amazon.in amazon.com amazon.co.uk amzn.in amzn.to a.co myntra.com flipkart.com fkrt.it'.split()
CDNS = 'm.media-amazon.com images-amazon.com ssl-images-amazon.com myntraassets.com flixcart.com ajio.com reliancejio.com'.split()
HOST = '127.0.0.1:8765'


def download(url, image=False):
    for _ in range(5):
        u = urlsplit(url)
        host = u.hostname or ''
        allowed = STORES + (CDNS if image else [])
        if (u.scheme != 'https' or u.username is not None or u.port not in (None,443)
                or not host.isascii() or not any(host == d or host.endswith('.'+d) for d in allowed)):
            raise ValueError('Unsupported URL')
        conn = http.client.HTTPSConnection(host, timeout=5)
        try:
            conn.request('GET', (u.path or '/') + ('?'+u.query if u.query else ''),
                         headers={'User-Agent':'ModaWardrobe/1.0','Accept-Encoding':'identity'})
            res = conn.getresponse()
            if res.status in (301,302,303,307,308):
                url = urljoin(url,res.getheader('Location',''))
                continue
            mime = res.headers.get_content_type()
            if res.status != 200 or mime not in (['image/jpeg','image/png','image/webp'] if image else ['text/html','application/xhtml+xml']):
                raise ValueError('Unsupported response')
            data = res.read(5_000_001)
            if len(data)>5_000_000:
                raise ValueError('Oversize')
            return url,mime,data
        finally:
            conn.close()
    raise ValueError('Too many redirects')


class Metadata(HTMLParser):
    def __init__(self):
        super().__init__()
        self.meta, self.products, self.ld = {}, [], False

    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='script':
            self.ld=(a.get('type') or '').lower()=='application/ld+json'
        if tag=='meta':
            key=a.get('property') or a.get('name') or a.get('itemprop')
            if key and a.get('content'):
                self.meta.setdefault(key.lower(),a['content'])
        if tag=='img' and a.get('id')=='landingImage':
            self.meta['image']=a.get('src')

    def handle_endtag(self,tag):
        if tag=='script':
            self.ld=False

    def handle_data(self,data):
        if self.ld:
            try:
                self.collect(json.loads(data))
            except (ValueError,RecursionError):
                pass

    def collect(self,node):
        if isinstance(node,list):
            for child in node:
                self.collect(child)
        elif isinstance(node,dict):
            if 'Product' in str(node.get('@type','')):
                self.products.append(node)
            for key in ('@graph','mainEntity','hasVariant'):
                if key in node:
                    self.collect(node[key])


def first(value):
    return next(iter(value),None) if isinstance(value,list) else value


def parse(html):
    page=Metadata()
    page.feed(html)
    p=next(iter(page.products),{})
    def field(obj,key,*keys):
        return first(obj.get(key)) or next((page.meta[k] for k in keys if page.meta.get(k)), '')
    offer=first(p.get('offers')) or {}
    if not isinstance(offer,dict):
        offer={}
    price=field(offer,'price','product:price:amount','og:price:amount','price') or offer.get('lowPrice','')
    currency=field(offer,'priceCurrency','product:price:currency','og:price:currency','pricecurrency')
    brand=field(p,'brand','product:brand','brand')
    image=field(p,'image','og:image','twitter:image','image')
    return dict(name=str(field(p,'name','og:title','twitter:title'))[:80],
                brand=str(brand.get('name','') if isinstance(brand,dict) else brand)[:80],
                colour=str(field(p,'color','product:color','color'))[:50],
                price=f'{currency} {price}'.strip() if price!='' else '',
                image=image.get('url','') if isinstance(image,dict) else image)


def product(url):
    base,_,body=download(url)
    data=parse(body.decode('utf-8','replace'))
    image=data.pop('image')
    if image:
        try:
            _,mime,payload=download(urljoin(base,image),True)
            data['src']='data:'+mime+';base64,'+base64.b64encode(payload).decode()
        except (ValueError,TypeError,OSError,http.client.HTTPException):
            pass
    return data


ROOT = Path(__file__).resolve().parent
WEB = ROOT / 'web'
STATIC = {
    '/manifest.webmanifest': 'application/manifest+json',
    '/icon-180.png': 'image/png',
    '/icon-192.png': 'image/png',
    '/icon-512.png': 'image/png',
}


def build_shell():
    """Load immutable assets once per server launch. Never cache user data."""
    files = {key: ((WEB / key[1:]).read_bytes(), mime) for key, mime in STATIC.items()}
    page = (ROOT / 'preview.html').read_bytes()
    head = (WEB / 'head.html').read_bytes()
    files['/'] = (page.replace(b'</head>', head + b'</head>', 1), 'text/html; charset=utf-8')
    worker = (WEB / 'sw.js').read_bytes()
    digest = hashlib.sha256(worker)
    for payload, _ in files.values():
        digest.update(payload)
    files['/sw.js'] = (worker.replace(b'__VERSION__', digest.hexdigest().encode()), 'text/javascript')
    files['/preview.html'] = files['/']
    return files


class Handler(BaseHTTPRequestHandler):
    def reply(self,body,kind):
        self.send_response(200)
        self.send_header('Content-Type',kind)
        self.send_header('Cache-Control','no-store')
        self.send_header('Content-Length',str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        path = self.path.partition('?')[0]
        if self.headers.get('Host')!=HOST or path not in self.server.shell:
            return self.send_error(404)
        self.reply(*self.server.shell[path])

    def do_POST(self):
        if (self.headers.get('Host')!=HOST or self.headers.get('Origin')!='http://'+HOST
                or self.path!='/import' or self.headers.get_content_type()!='application/json'):
            return self.send_error(403)
        try:
            n=int(self.headers.get('Content-Length','0'))
            if not 0<n<=8192:
                raise ValueError
            data=product(json.loads(self.rfile.read(n))['url'])
        except (KeyError,ValueError,TypeError,AttributeError,OSError,http.client.HTTPException):
            data={}
        self.reply(json.dumps(data).encode(),'application/json')


if __name__=='__main__':
    print('Open http://'+HOST+'/')
    with ThreadingHTTPServer(('127.0.0.1',8765),Handler) as app:
        app.shell = build_shell()
        app.serve_forever()
