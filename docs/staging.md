# Staging the first móda workflow

The new projects live beside the working application. They support an invited account, adding a dress and assigning a one-piece look to an event. Multi-piece styling, reports, retailer import, backup transfer and full wardrobe editing remain in the existing app. Keep the current app installed.

## Run on a connected build machine

Start at the repository root. Use Node 24 with npm, Python 3.12 and a new private HTTPS staging hostname. Use disposable test data. Never point these processes at the production database.

1. Run `npm install`, review the generated lockfile and run `npm test` and `npm run typecheck`. The first connected build must confirm dependency compatibility and commit the reviewed lockfile. Use `npm ci` thereafter.
2. Create the API environment and configure a fresh database. Replace the example origin and test address.

```sh
python3 -m venv .venv-api
. .venv-api/bin/activate
python -m pip install -r services/api/requirements.txt
python -m services.api.check_contract
export MODA_ORIGIN=https://stage.example.test
export MODA_EMAILS=qa@example.test
export MODA_DB="$(mktemp -d)/stage.sqlite3"
python invite.py qa@example.test
python -m uvicorn services.api.main:create_app --factory --host 127.0.0.1 --port 8000
```

3. Keep the invitation code private. In a second terminal follow the [web build instructions](../apps/web/README.md). Route HTTPS at the configured hostname to Next.js, preserving Origin and allowing up to 32 MiB. For large requests route `/api/` directly to FastAPI through the same HTTPS proxy. Do not expose port 8000 publicly.
4. Point both [Expo clients](../apps/mobile/README.md) at that same public HTTPS origin. Use the same test account on each. Test session cookies on actual devices before considering token changes.
5. Run the [acceptance scenario](../QUALITY.md). The JSON fixture is a backup, not a database dump. The automated bridge test explicitly maps its events and saved looks to the legacy storage keys. Do not use it to overwrite a personal wardrobe.

## Evidence and rollback

The new API reuses the existing SQLite account service with versioned snapshots. The migration bridge test drives the existing WSGI service directly using an in-memory HTTP adapter. It does not test native networking, FastAPI or image decoding. The new CI jobs check the FastAPI contract, TypeScript and client builds on a connected runner. A successful Expo export is not a device build.

If staging fails, stop the staging processes. No rollback of existing data is necessary. Do not move live data to PostgreSQL or private image storage until the product owner approves the first workflow and data rehearsals in the [plan](migration-plan.md).
