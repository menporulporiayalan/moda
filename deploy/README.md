# Private HTTPS deployment

Use one Docker host with local storage, a trusted TLS certificate and an HTTPS reverse proxy running on the host. Limit access to the host through your VPN or private network. Use one instance per database. The container runs Gunicorn as UID and GID 10001. The image pins [Gunicorn on PyPI](https://pypi.org/project/gunicorn/27.0.1/).

## Start the app

From the repository root, build the image. Set the exact HTTPS origin including any nonstandard port and omit the trailing slash. Use a comma-separated list of invited addresses. Replace the example values before running.

```sh
docker build --pull -t moda:private .
docker volume create moda-data
docker run -d --name moda --restart unless-stopped \
  --publish 127.0.0.1:8000:8000 \
  --mount type=volume,source=moda-data,target=/data \
  --env MODA_ORIGIN=https://moda.example.org \
  --env MODA_EMAILS=owner@example.org,friend@example.org \
  --env MODA_DB=/data/moda.sqlite3 \
  --cap-drop ALL --security-opt=no-new-privileges \
  moda:private
docker logs moda
```

Keep the volume mounted at `/data` so SQLite can create journal files. If using a bind mount, prepare a private directory owned by 10001:10001. Keep credentials and database backups outside the repository.

## Configure TLS

Example Nginx server block for a host with an existing certificate. Replace the hostname and certificate paths. Keep the HTTP upstream on loopback. Preserve the request origin and avoid caching authenticated responses.

```nginx
server {
    listen 443 ssl;
    server_name moda.example.org;
    ssl_certificate /etc/nginx/certs/moda-fullchain.pem;
    ssl_certificate_key /etc/nginx/certs/moda-key.pem;
    client_max_body_size 32m;

    location / {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $http_host;
        proxy_set_header X-Forwarded-Proto https;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_read_timeout 95s;
        proxy_cache off;
    }
}
```

Validate the proxy configuration with `nginx -t` and reload it. Verify the certificate and page over HTTPS. A complete request, including any encoded images, must fit within 32 MiB.

## Invite and verify

For each allowed email, run the following privately after startup.

```sh
docker exec moda python invite.py owner@example.org
```

Deliver the printed one-time code directly to the intended person. Keep codes out of tickets and logs. Verify signup, rejection of a reused code, sign-in and access isolation across two accounts. Save an outfit and confirm it persists after `docker restart moda`.

## Updates and recovery

Before an update, stop the app with `docker stop moda` and back up the entire volume, including any SQLite sidecars, to encrypted storage. Test the backup against a separate volume. Keep the previous image tag for rollback. Remove the stopped container with `docker rm moda`, rebuild and repeat the run command with the same named volume and settings. If a migration fails, restore the matching backup and previous image before reopening access.

## Connected mobile builds

Use the same hostname on all devices, with a trusted HTTPS certificate on port 443. Do not include the scheme or a path in mobile build settings. Without a host both apps use the offline demo and its independent storage. Hosted mode needs connectivity, stores the wardrobe on the server and never falls back to the demo on a network error.

- Android: run `gradle -p android -PmodaHost=moda.example.org assembleDebug` with JDK 17. Only the configured site is loaded as the wardrobe.
- iOS: build the Moda scheme with `MODA_HOST=moda.example.org` as an Xcode build setting. Inspect the built Info.plist for the ModaHost key before distributing. The file-based storage bridge is disabled in hosted mode.

Use a fresh hostname separate from the preview web app so an existing offline worker cannot intercept requests. The hosted app opens with no sample pieces. Transfer a previous wardrobe via Backup and wait for “Changes saved” before switching devices. Reload to pick up changes made on another device. Concurrent writes to an older revision are rejected.

## Account support

Verify the owner's identity before recovery. In a private interactive terminal, use `docker exec -it moda python invite.py --reset owner@example.org`. Enter the new password at the hidden prompt. All existing sessions for that account are revoked. Do not send passwords through chat or command arguments. Invitations expire after one day.

Account → Delete account requires the current password and removes the live wardrobe and sessions. Encrypted host backups and user-exported files are separate. Agree a backup retention policy before inviting anyone. SQLite data is not encrypted by the application. Use encrypted host storage and restrict administrative access.
