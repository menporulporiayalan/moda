"""Run from repo root with python -m services.api.check_contract."""
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from fastapi.testclient import TestClient
from accounts import Accounts
from .main import make_api


def main():
    email='tester@example.test'
    origin='https://stage.example.test'
    fixture=json.loads(Path('tests/fixtures/three-event-day.json').read_text())
    with TemporaryDirectory() as tmp:
        accounts=Accounts(Path(tmp)/'staging.db',{email})
        app=make_api(origin,accounts)
        clients=[TestClient(app,base_url=origin,headers={'X-Moda-Client':'migration','X-Moda-Account':email}) for _ in range(3)]
        phone,web,other=clients
        credentials=dict(email=email,password='disposable test credentials')
        assert phone.post('/api/signup',json={**credentials,'firstName':'QA','age':30,
            'sex':'Prefer not to say','inviteCode':accounts.invite(email)}).status_code==200
        for c in (web,other):
            assert c.post('/api/login',json=credentials).status_code==200
        assert web.get('/api/session',headers={'Origin':'https://untrusted.test'}).status_code==403
        url='/api/wardrobe'
        before=phone.get(url).json()
        before['data']['moda-events-v3']=json.dumps(fixture['events'])
        assert phone.put(url,json=before).status_code==200
        assert web.put(url,json=before).status_code==409
        assert other.get(url).json()['data']==before['data']
        assert phone.post('/api/logout',json={}).status_code==200
        assert phone.get(url).status_code==401
        assert web.get(url).status_code==200
        for c in clients:
            c.close()


if __name__=='__main__':
    main()
