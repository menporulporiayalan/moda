"""Exercise the real legacy HTTP service in memory with synthetic accounts."""
import io
import json
import sys
import tempfile
from pathlib import Path
from accounts import Accounts
from production import make_app

with tempfile.TemporaryDirectory() as temp:
    email='qa@example.test'
    db=Accounts(Path(temp)/'stage.sqlite3',{email})
    origin='https://stage.example.test'
    application=make_app(origin,db)
    cookies={}
    print(db.invite(email),flush=True)
    for line in sys.stdin:
        device,path,options=json.loads(line)
        raw=options.get('body','').encode()
        env=dict(HTTP_HOST='stage.example.test', HTTP_ORIGIN=origin,
                 HTTP_COOKIE=cookies.get(device,''),
                 HTTP_X_MODA_ACCOUNT=options['headers'].get('X-Moda-Account',''),
                 REQUEST_METHOD=options['method'],PATH_INFO=path,
                 CONTENT_LENGTH=str(len(raw)),CONTENT_TYPE='application/json')
        env['wsgi.input']=io.BytesIO(raw)
        output=[]
        result=b''.join(application(env,lambda status,headers:output.extend([int(status[:3]),dict(headers)])))
        if 'Set-Cookie' in output[1]:
            cookies[device]=output[1]['Set-Cookie'].split(';')[0]
        print(json.dumps([output[0],json.loads(result)]),flush=True)
