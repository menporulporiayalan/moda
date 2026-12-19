"""Invitation-only, single-host WSGI application. Never serves the demo."""
import json
import os
import re
from http import HTTPStatus
from http.cookies import SimpleCookie, CookieError
from urllib.parse import urlsplit, unquote

from accounts import Problem
from invite import configured_accounts
from server import ROOT, WEB, product

COOKIE='__Host-moda'
LIMIT=32*1024*1024


def assets():
    source=(ROOT/'drape.html').read_text()
    html, scripts=source.split('<script>',1)
    shared=scripts.split('</script>',1)[0]
    shared=shared[:shared.index('function entry(')]+shared[shared.index('const views=[]'):]
    shared=shared.replace("window.location?.hash==='#login'?'login':null","null")
    shared=shared.replace("window.location?.origin==='http://127.0.0.1:8765'","true")
    shared=re.sub(r'let day=today,events=.*','let day=today,events=[]',shared)
    shared=re.sub(r'<div class="weather">.*?</small></div>','',shared)
    html=html.replace('</style>',(WEB/'account.css').read_text()+'\n#switch{display:none!important}</style>')
    html+='<script src="/app.js"></script></body></html>'
    js=(WEB/'account.js').read_text()+'\nstartModa(function(localStorage){\n'+shared+';\n'+(WEB/'backup.js').read_text()+'\n});'
    files={'/':(html.encode(),'text/html; charset=utf-8'),'/app.js':(js.encode(),'text/javascript')}
    for name in ('campaign.webp','collection.webp','dresses.webp','extras.webp','moda.svg'):
        files['/assets/'+name]=((ROOT/'assets'/name).read_bytes(),'image/svg+xml' if name.endswith('.svg') else 'image/webp')
    return files


def make_app(origin,db):
    parsed=urlsplit(origin)
    if parsed.scheme!='https' or not parsed.hostname or parsed.username or origin!='https://'+parsed.netloc:
        raise ValueError('MODA_ORIGIN must be an HTTPS origin without a trailing slash.')
    files=assets()

    def app(env,start):
        headers=[('Cache-Control','private, no-store'),('X-Content-Type-Options','nosniff'),
                 ('Strict-Transport-Security','max-age=31536000'),('Referrer-Policy','no-referrer'),
                 ('Content-Security-Policy',"default-src 'none'; script-src 'self'; connect-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'")]

        def reply(data,status=200,mime='application/json'):
            raw=data if isinstance(data,bytes) else json.dumps(data).encode()
            start(f'{status} {HTTPStatus(status).phrase}',headers+[('Content-Type',mime),('Content-Length',str(len(raw)))])
            return [raw]

        def cookie(token):
            seconds=604800 if token else 0
            headers.append(('Set-Cookie',f'{COOKIE}={token}; Path=/; Max-Age={seconds}; Secure; HttpOnly; SameSite=Strict'))

        try:
            if env.get('HTTP_HOST')!=parsed.netloc:
                raise Problem('Invalid host.',403)
            method,path=env['REQUEST_METHOD'],env['PATH_INFO']
            if method=='GET' and path in files:
                raw,mime=files[path]
                return reply(raw,200,mime)
            jar=SimpleCookie(env.get('HTTP_COOKIE',''))
            token=jar[COOKIE].value if COOKIE in jar else ''
            if method in ('POST','PUT'):
                if env.get('HTTP_ORIGIN')!=origin or env.get('CONTENT_TYPE','').split(';')[0]!='application/json':
                    raise Problem('Invalid request origin or content type.',403)
                n=int(env.get('CONTENT_LENGTH') or 0)
                if not 0<n<=(LIMIT if path=='/api/wardrobe' else 8192):
                    raise Problem('Request size exceeded.',413)
                body=json.loads(env['wsgi.input'].read(n))
                if not isinstance(body,dict):
                    raise Problem('Invalid request.')
                if method=='POST' and path in ('/api/login','/api/signup'):
                    db.throttle('site',60)
                    db.throttle('auth:'+str(body.get('email')).strip().lower())
                    new=db.signup(body) if path.endswith('signup') else db.login(body)
                    db.logout(token)
                    cookie(new)
                    return reply(db.session(new))
            user=db.session(token)
            if method=='GET' and path=='/api/session':
                return reply(user)
            if method=='POST' and path=='/import':
                db.throttle('import:'+user['email'],20)
                try:
                    return reply(product(body['url']))
                except (OSError,ValueError,TypeError,KeyError,AttributeError):
                    return reply({})
            if unquote(env.get('HTTP_X_MODA_ACCOUNT',''))!=user['email']:
                raise Problem('Account changed. Reload to continue.',409)
            if method=='POST' and path=='/api/erase':
                db.erase(token,body['password'])
                cookie('')
                return reply({})
            if method=='POST' and path=='/api/logout':
                db.logout(token)
                cookie('')
                return reply({})
            if path=='/api/wardrobe':
                if method=='GET':
                    return reply(db.read(token))
                if method=='PUT':
                    return reply(db.write(token,body['version'],body['data']))
            raise Problem('Not found.',404)
        except Problem as error:
            return reply(dict(error=str(error)),error.status)
        except (ValueError,TypeError,KeyError,CookieError,RecursionError):
            return reply(dict(error='Invalid request.'),400)
    return app


def create_app():
    return make_app(os.environ['MODA_ORIGIN'],configured_accounts())
