# móda web · staging

For the Supabase web beta follow [the setup guide](../../supabase/README.md). The instructions below apply to FastAPI mode.

From the repository root, install the npm workspace dependencies and run:

    npm run typecheck -w @moda/web
    npm run build -w @moda/web
    npm run start -w @moda/web

Next.js serves the browser UI. Set `MODA_API_ORIGIN` at build time if FastAPI is not at `http://127.0.0.1:8000`. Publish only the Next.js origin through HTTPS with the same origin configured as FastAPI’s `MODA_ORIGIN`. The browser uses relative `/api` paths and secure session cookies. Keep this staging origin separate from the preview and production data.

Use an invited test account. Add a JPEG, PNG or WebP dress, review its preview and save it. On another client, refresh to check it arrived. Select the dress, choose a day and use an existing event or enter the event name and time. Give the look a name, save and verify the other events retain their original outfits. Refresh after any uncertain write before retrying.
