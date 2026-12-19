"""Private wardrobe accounts. Each operation owns a short SQLite transaction."""
import hashlib
import hmac
import json
import re
import secrets
import sqlite3
import time
from contextlib import contextmanager


class Problem(ValueError):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.status = status


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def password_hash(password, salt):
    return hashlib.scrypt(password.encode(), salt=salt, n=2**17, r=8, p=1, maxmem=256*1024*1024)


def email_of(value):
    if not isinstance(value, str):
        raise Problem('Enter your email address.')
    email = value.strip().lower()
    if len(email)>254 or not re.fullmatch(r'[^@\s]+@[^@\s]+\.[^@\s]+',email):
        raise Problem('Enter a valid email address.')
    return email


class Accounts:
    def __init__(self, path, approved=None):
        self.path = path
        self.approved = approved
        with self.db() as db:
            db.executescript("""
              CREATE TABLE IF NOT EXISTS users(
                email TEXT PRIMARY KEY, first_name TEXT, age INTEGER, sex TEXT,
                salt BLOB, verifier BLOB, version INTEGER DEFAULT 0, wardrobe TEXT DEFAULT '{}');
              CREATE TABLE IF NOT EXISTS sessions(
                id TEXT PRIMARY KEY, email TEXT, expires INTEGER);
              CREATE TABLE IF NOT EXISTS invitations(
                email TEXT PRIMARY KEY, code TEXT, expires INTEGER);
              CREATE TABLE IF NOT EXISTS attempts(
                id TEXT PRIMARY KEY, count INTEGER, expires INTEGER);
            """)

    @contextmanager
    def db(self):
        conn = sqlite3.connect(self.path, timeout=10)
        try:
            with conn:
                yield conn
        finally:
            conn.close()

    def invite(self,email):
        email=email_of(email)
        if self.approved is None or email not in self.approved:
            raise Problem('Email is not on the invitation list.')
        code=secrets.token_urlsafe(24)
        with self.db() as db:
            if db.execute('SELECT 1 FROM users WHERE email=?',(email,)).fetchone():
                raise Problem('Already registered.')
            db.execute('INSERT OR REPLACE INTO invitations VALUES(?,?,?)',
                       (email,digest(code),int(time.time())+86400))
        return code

    def throttle(self,key,limit=10):
        now=int(time.time())
        with self.db() as db:
            db.execute('DELETE FROM attempts WHERE expires<=?',(now,))
            db.execute('INSERT INTO attempts VALUES(?,1,?) ON CONFLICT(id) DO UPDATE SET count=count+1',
                       (digest(key),now+300))
            count=db.execute('SELECT count FROM attempts WHERE id=?',(digest(key),)).fetchone()[0]
        if count>limit:
            raise Problem('Too many attempts. Try again in five minutes.',429)

    def _issue(self,db,email):
        token=secrets.token_urlsafe(32)
        now=int(time.time())
        db.execute('DELETE FROM sessions WHERE expires<=?',(now,))
        db.execute('INSERT INTO sessions VALUES(?,?,?)',(digest(token),email,now+7*86400))
        return token

    def signup(self,fields):
        email=email_of(fields.get('email'))
        name=fields.get('firstName')
        pw=fields.get('password')
        sex=fields.get('sex')
        age=str(fields.get('age',''))
        if not isinstance(name,str) or not 1<=len(name.strip())<=80 or not isinstance(sex,str) or not 1<=len(sex)<=50 or not age.isascii() or not age.isdigit() or not 1<=int(age)<=120:
            raise Problem('Check your name, age and sex.')
        if not isinstance(pw,str) or not 15<=len(pw)<=128:
            raise Problem('Use a password with 15 to 128 characters.')
        if self.approved is not None and email not in self.approved:
            raise Problem('Invalid or expired invitation.',403)
        salt=secrets.token_bytes(16)
        verifier=password_hash(pw,salt)
        with self.db() as db:
            if self.approved is not None:
                used=db.execute('DELETE FROM invitations WHERE email=? AND code=? AND expires>?',
                    (email,digest(str(fields.get('inviteCode','')).strip()),int(time.time())))
                if not used.rowcount:
                    raise Problem('Invalid or expired invitation.',403)
            try:
                db.execute('INSERT INTO users(email,first_name,age,sex,salt,verifier) VALUES(?,?,?,?,?,?)',
                           (email,name.strip(),int(age),sex,salt,verifier))
            except sqlite3.IntegrityError:
                raise Problem('Unable to register this account.',409)
            return self._issue(db,email)

    def login(self,fields):
        email=email_of(fields.get('email'))
        pw=fields.get('password')
        if not isinstance(pw,str) or not 1<=len(pw)<=128:
            raise Problem('Incorrect email or password.',401)
        with self.db() as db:
            row=db.execute('SELECT salt,verifier FROM users WHERE email=?',(email,)).fetchone()
            actual=password_hash(pw,row[0] if row else bytes(16))
            if not row or not hmac.compare_digest(actual,row[1]) or (self.approved is not None and email not in self.approved):
                raise Problem('Incorrect email or password.',401)
            return self._issue(db,email)

    def session(self,token):
        if not isinstance(token,str) or not token:
            raise Problem('Please log in.',401)
        with self.db() as db:
            row=db.execute('SELECT email,first_name FROM sessions JOIN users USING(email) WHERE id=? AND expires>?',
                           (digest(token),int(time.time()))).fetchone()
        if not row or (self.approved is not None and row[0] not in self.approved):
            raise Problem('Please log in.',401)
        return dict(email=row[0],firstName=row[1])

    def logout(self,token):
        with self.db() as db:
            db.execute('DELETE FROM sessions WHERE id=?',(digest(token),))

    def read(self,token):
        email=self.session(token)['email']
        with self.db() as db:
            version,raw=db.execute('SELECT version,wardrobe FROM users WHERE email=?',(email,)).fetchone()
        return dict(version=version,data=json.loads(raw))

    def write(self,token,version,data):
        email=self.session(token)['email']
        if type(version)!=int or not 0<=version<2**53 or not isinstance(data,dict):
            raise Problem('Invalid wardrobe.')
        for key,value in data.items():
            if not re.fullmatch(r'drape-photos-v1|moda-(catalog-v1|events-v3|favourites-v1|looks-v2|packed-v3-\d{4}-\d\d-\d\d)',key) or not isinstance(value,str):
                raise Problem('Unexpected wardrobe field.')
            parsed=json.loads(value)
            if not isinstance(parsed,dict if key=='moda-catalog-v1' else list):
                raise Problem('Invalid wardrobe field.')
        with self.db() as db:
            result=db.execute('UPDATE users SET wardrobe=?,version=version+1 WHERE email=? AND version=?',
                              (json.dumps(data,ensure_ascii=False),email,version))
            if not result.rowcount:
                raise Problem('Wardrobe changed on another device. Reload to continue.',409)
        return dict(version=version+1)

    def erase(self,token,password):
        email=self.session(token)['email']
        self.throttle('erase:'+email)
        if not isinstance(password,str) or not 15<=len(password)<=128:
            raise Problem('Incorrect password.',403)
        with self.db() as db:
            row=db.execute('SELECT salt,verifier FROM users WHERE email=?',(email,)).fetchone()
            if not row or not hmac.compare_digest(password_hash(password,row[0]),row[1]):
                raise Problem('Incorrect password.',403)
            db.execute('PRAGMA secure_delete=ON')
            changed=db.execute('DELETE FROM users WHERE email=? AND verifier=?',(email,row[1]))
            if not changed.rowcount:
                raise Problem('Account changed. Log in again.',409)
            db.execute('DELETE FROM sessions WHERE email=?',(email,))
            db.execute('DELETE FROM invitations WHERE email=?',(email,))

    def reset(self,email,password):
        """Host-only recovery after independent identity verification."""
        email=email_of(email)
        if self.approved is None or email not in self.approved or not 15<=len(password)<=128:
            raise Problem('Check the approved address and password length.')
        salt=secrets.token_bytes(16)
        verifier=password_hash(password,salt)
        with self.db() as db:
            changed=db.execute('UPDATE users SET salt=?,verifier=? WHERE email=?',(salt,verifier,email))
            if not changed.rowcount:
                raise Problem('No registered account.')
            db.execute('DELETE FROM sessions WHERE email=?',(email,))
