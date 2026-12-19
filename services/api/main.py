"""Milestone 1. Staging only, no production writes or schema changes."""
import os
from urllib.parse import urlsplit, unquote

from fastapi import FastAPI, Request, Response
from fastapi.responses import JSONResponse
from accounts import Problem
from invite import configured_accounts
from production import COOKIE, LIMIT


def make_api(origin, accounts):
    url=urlsplit(origin)
    if url.scheme!='https' or not url.hostname or origin!='https://'+url.netloc or url.username:
        raise ValueError('Set MODA_ORIGIN to the public HTTPS staging origin')
    app=FastAPI(docs_url=None,redoc_url=None,openapi_url=None)

    @app.exception_handler(Problem)
    async def problem(request,error):
        return JSONResponse({'error':str(error)},status_code=error.status)

    @app.middleware('http')
    async def boundary(request,call_next):
        headers=request.headers
        # Native fetch omits Origin. Require a non-simple custom header on
        # every request and never enable cross-origin browser access.
        if headers.get('origin',origin)!=origin or headers.get('x-moda-client')!='migration':
            return JSONResponse({'error':'Invalid client.'},403)
        if request.method!='GET':
            size=headers.get('content-length','')
            cap=LIMIT if request.url.path=='/api/wardrobe' else 8192
            if not size.isdecimal() or len(size)>10 or not 0<int(size)<=cap:
                return JSONResponse({'error':'Missing size or request too large.'},413)
            if headers.get('content-type','').split(';')[0]!='application/json':
                return JSONResponse({'error':'JSON required.'},415)
        result=await call_next(request)
        result.headers['Cache-Control']='private, no-store'
        result.headers['X-Content-Type-Options']='nosniff'
        return result

    def identity(request):
        token=request.cookies.get(COOKIE,'')
        user=accounts.session(token)
        if unquote(request.headers.get('x-moda-account',''))!=user['email']:
            raise Problem('Account changed. Sign in again.',409)
        return token

    def authenticate(request,response,fields,signup):
        accounts.throttle('site',60)
        accounts.throttle('auth:'+str(fields.get('email')).strip().lower())
        token=(accounts.signup if signup else accounts.login)(fields)
        accounts.logout(request.cookies.get(COOKIE,''))
        response.set_cookie(COOKIE,token,max_age=604800,secure=True,httponly=True,samesite='strict')
        return accounts.session(token)

    @app.post('/api/signup')
    def signup(request:Request,response:Response,fields:dict):
        return authenticate(request,response,fields,True)

    @app.post('/api/login')
    def login(request:Request,response:Response,fields:dict):
        return authenticate(request,response,fields,False)

    @app.get('/api/session')
    def session(request:Request):
        return accounts.session(request.cookies.get(COOKIE,''))

    @app.post('/api/logout')
    def logout(request:Request,response:Response):
        accounts.logout(identity(request))
        response.delete_cookie(COOKIE,secure=True,httponly=True,samesite='strict')
        return {}

    @app.get('/api/wardrobe')
    def load(request:Request):
        return accounts.read(identity(request))

    @app.put('/api/wardrobe')
    def save(request:Request,body:dict):
        try:
            return accounts.write(identity(request),body.get('version'),body.get('data'))
        except Problem:
            raise
        except (TypeError,ValueError,RecursionError):
            raise Problem('Invalid snapshot.')

    return app


def create_app():
    return make_api(os.environ['MODA_ORIGIN'],configured_accounts())
