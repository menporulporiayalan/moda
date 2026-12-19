"""Account service regression checks. Each case owns a temporary database."""
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import patch
import time

from accounts import Accounts


class AccountTests(TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.path = Path(temp.name) / 'accounts.sqlite'
        self.accounts = Accounts(self.path)
        self.profile = dict(email='ada@example.test', firstName='Ada', age=28,
                            sex='Prefer not to say', password='a-long-unique-test-passphrase!')
        self.login = dict(email=self.profile['email'], password=self.profile['password'])
        self.data = {'moda-events-v3': '[]'}

    def test_password_and_session_secrets(self):
        token = self.accounts.signup(self.profile)
        self.assertIsInstance(token, str)
        self.assertTrue(token)
        self.assertEqual(self.accounts.session(token),
                         dict(email=self.profile['email'], firstName='Ada'))
        with self.assertRaises(ValueError) as caught:
            self.accounts.login({**self.login, 'password': 'incorrect-passphrase'})
        self.assertNotIn('incorrect-passphrase', str(caught.exception))
        other = self.accounts.login(self.login)
        self.assertNotEqual(token, other)
        for file in self.path.parent.iterdir():
            if file.is_file():
                content = file.read_bytes()
                self.assertNotIn(self.profile['password'].encode(), content)
                self.assertNotIn(other.encode(), content)

    def test_short_password_and_duplicate_account(self):
        for length in [14, 129]:
            with self.subTest(length=length), self.assertRaises(ValueError):
                self.accounts.signup({**self.profile, 'password': 'a' * length})
        self.accounts.signup(self.profile)
        with self.assertRaises(ValueError):
            self.accounts.signup({**self.profile, 'email': 'ADA@example.test'})

    def test_unsupported_keys_rejected_atomically(self):
        token = self.accounts.signup(self.profile)
        original = self.accounts.read(token)
        for key in ('session', 'moda-unknown', '__proto__'):
            with self.subTest(key=key), self.assertRaises(ValueError):
                self.accounts.write(token, original['version'], {**self.data, key: '[]'})
            self.assertEqual(self.accounts.read(token), original)

    def test_accounts_have_independent_wardrobes(self):
        first = self.accounts.signup(self.profile)
        second = self.accounts.signup({**self.profile, 'email': 'bob@example.test',
                                       'firstName': 'Bob'})
        before = self.accounts.read(second)
        version = self.accounts.read(first)['version']
        saved = self.accounts.write(first, version, self.data)
        self.assertEqual(self.accounts.read(second), before)
        reopened = Accounts(self.path)
        token = reopened.login(self.login)
        self.assertEqual(reopened.read(token), {'version': saved['version'], 'data': self.data})

    def test_two_sessions_cannot_overwrite_stale_version(self):
        first = self.accounts.signup(self.profile)
        second = self.accounts.login(self.login)
        original = self.accounts.read(second)
        saved = self.accounts.write(first, original['version'], self.data)
        self.assertGreater(saved['version'], original['version'])
        with self.assertRaises(ValueError):
            self.accounts.write(second, original['version'], self.data)
        self.assertEqual(self.accounts.read(second), {'version': saved['version'], 'data': self.data})

    def assert_denied(self, token):
        for method, args in [('session', ()), ('read', ()), ('write', (0, self.data))]:
            with self.subTest(method=method), self.assertRaises(ValueError):
                getattr(self.accounts, method)(token, *args)

    def test_logout_revokes_access(self):
        token = self.accounts.signup(self.profile)
        self.accounts.logout(token)
        self.assert_denied(token)
        self.assert_denied('unknown-session')

    def test_expiry_revokes_access(self):
        token = self.accounts.signup(self.profile)
        with patch('time.time', return_value=time.time() + 6 * 86400):
            self.assertEqual(self.accounts.session(token)['firstName'], 'Ada')
        with patch('time.time', return_value=time.time() + 7 * 86400 + 1):
            self.assert_denied(token)
