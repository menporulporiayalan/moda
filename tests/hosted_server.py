"""Isolated loopback HTTPS test host for Playwright. Never uses production records."""
import ssl
import sys
from tempfile import TemporaryDirectory
from pathlib import Path
from wsgiref.simple_server import make_server
from accounts import Accounts
from production import make_app

with TemporaryDirectory() as directory:
    emails=['a@example.test','b@example.test']
    db=Accounts(Path(directory)/'test.sqlite',set(emails))
    context=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    context.load_cert_chain(sys.argv[1],sys.argv[2])
    with make_server('127.0.0.1',9876,make_app('https://127.0.0.1:9876',db)) as server:
        server.socket=context.wrap_socket(server.socket,server_side=True)
        print(*[db.invite(e) for e in emails],flush=True)
        server.serve_forever()
