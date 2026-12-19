"""Issue a one-use invitation. Run privately on the server."""
import os
import sys
from accounts import Accounts, email_of


def configured_accounts():
    allowed={email_of(e) for e in os.environ['MODA_EMAILS'].split(',') if e.strip()}
    if not allowed:
        raise ValueError('Set MODA_EMAILS to the approved addresses.')
    return Accounts(os.environ['MODA_DB'],allowed)


if __name__=='__main__':
    if len(sys.argv)==3 and sys.argv[1]=='--reset':
        from getpass import getpass
        if not sys.stdin.isatty():
            sys.exit('Run in a private interactive terminal.')
        password=getpass('New password (15–128 characters): ')
        if password!=getpass('Confirm password: '):
            sys.exit('Passwords did not match.')
        configured_accounts().reset(sys.argv[2],password)
        sys.exit(0)
    if len(sys.argv)!=2:
        sys.exit('Usage: python invite.py email')
    print(configured_accounts().invite(sys.argv[1]))
