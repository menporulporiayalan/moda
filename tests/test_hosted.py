import io
import json
import tempfile
import unittest
from pathlib import Path
from accounts import Accounts
from production import make_app


class Hosted(unittest.TestCase):
    def setUp(self):
        temp=tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.email='test@example.test'
        self.db=Accounts(Path(temp.name)/'test.db',{self.email})
        self.origin='https://closet.test'
        self.app=make_app(self.origin,self.db)
        self.cookie=''
        self.fields=dict(email=self.email,age=30,sex='Prefer not to say',firstName='Test',
                         password='example passphrase for tests')

    def call(self,path,body=None,status=200,**options):
        raw=json.dumps(body).encode()
        env=dict(HTTP_HOST='closet.test',HTTP_ORIGIN=self.origin,HTTP_COOKIE=self.cookie,
                 HTTP_X_MODA_ACCOUNT=self.email,PATH_INFO=path,CONTENT_TYPE='application/json',
                 REQUEST_METHOD='GET' if body is None else 'PUT' if path=='/api/wardrobe' else 'POST',
                 CONTENT_LENGTH=str(len(raw)))
        env['wsgi.input']=io.BytesIO(raw)
        reply=[]
        result=b''.join(self.app({**env,**options},lambda code,h:reply.extend([code,dict(h)])))
        self.assertEqual(int(reply[0][:3]),status,result[:120])
        headers=reply[1]
        self.assertIn('no-store',headers['Cache-Control'])
        if 'Set-Cookie' in headers:
            cookie=headers['Set-Cookie']
            for attr in ['Secure','HttpOnly','SameSite=Strict','__Host-moda=']:
                self.assertIn(attr,cookie)
            self.cookie=cookie.split(';')[0]
        if headers['Content-Type']=='application/json':
            return json.loads(result)
        return result

    def test_private_flow(self):
        self.call('/api/session',status=401)
        self.call('/api/signup',self.fields,403)
        self.fields['inviteCode']=self.db.invite(self.email)
        self.call('/api/signup',self.fields,403,HTTP_ORIGIN='https://third.test')
        self.call('/api/signup',self.fields)
        self.call('/api/signup',self.fields,403)
        self.assertEqual(self.call('/api/session')['email'],self.email)
        snapshot=self.call('/api/wardrobe')
        snapshot['data']={'moda-events-v3':'[]'}
        self.call('/api/wardrobe',snapshot,409,HTTP_X_MODA_ACCOUNT='stale@example.test')
        self.call('/api/wardrobe',snapshot)
        self.call('/api/wardrobe',snapshot,409)
        old=self.cookie
        self.call('/api/logout',{})
        self.call('/api/wardrobe',status=401,HTTP_COOKIE=old)
        self.call('/api/login',self.fields)
        self.assertEqual(self.call('/api/wardrobe')['data'],snapshot['data'])

    def test_no_demo(self):
        self.assertIn(b'/app.js',self.call('/'))
        script=self.call('/app.js')
        for fake in [b'Explore the demo',b'Sample forecast',b'Dinner party with friends']:
            self.assertNotIn(fake,script)
        self.call('/import',{'url':'https://example.test'},401)
        self.call('/api/session',status=403,HTTP_HOST='other.test')

    def test_recovery_and_deletion(self):
        self.fields['inviteCode']=self.db.invite(self.email)
        self.call('/api/signup',self.fields)
        revoked=self.cookie
        self.fields['password']='a new long test password'
        self.db.reset(self.email,self.fields['password'])
        self.call('/api/session',status=401,HTTP_COOKIE=revoked)
        self.call('/api/login',self.fields)
        self.call('/api/erase',{'password':'wrong password test'},403)
        self.call('/api/erase',self.fields)
        self.call('/api/session',status=401)
        self.call('/api/login',self.fields,401)
