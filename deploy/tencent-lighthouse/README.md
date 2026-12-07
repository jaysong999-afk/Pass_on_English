# Tencent Cloud Lighthouse (Singapore) deployment

This directory is the production deployment package for one Singapore Lighthouse
instance. Supabase remains external; only the Next.js application, its minute
scheduler, and the reverse proxy run on Lighthouse.

The operational SSOT is [`../../AI_GUIDE.md`](../../AI_GUIDE.md). The production
Supabase project is the Singapore project `mvngtkoqjejvwygikvhi`; the retired
project must never be used by runtime configuration.

## Recommended instance

- Region: Singapore
- Production IPv4: `43.134.7.175`
- OS: Ubuntu 24.04 LTS x86_64
- Minimum: 2 vCPU / 4 GB RAM / 60 GB SSD
- Firewall: allow TCP 80 and 443 from the internet; allow TCP 22 only from the
  administrator IP; do not expose port 3000
- Enable automatic snapshots before application upgrades

The 4 GB recommendation leaves headroom for an on-server Next.js Docker build.
For a 2 GB plan, build and push the image from CI instead of building on the host.

## Files and secrets

Production upgrades use immutable commit-based release directories at
`/opt/pass-on-english/releases/<git-short-sha>`. In the selected release, run:

```bash
cd /opt/pass-on-english/releases/<git-short-sha>/deploy/tencent-lighthouse
cp .env.production.example .env.production
chmod 600 .env.production
```

Fill every placeholder in `.env.production`. Public `NEXT_PUBLIC_*` values are
embedded during `docker compose build`, so changing them requires a rebuild.
Never copy `.env.local` to the server without reviewing it.

Before every build, verify that `NEXT_PUBLIC_SUPABASE_URL` is exactly
`https://mvngtkoqjejvwygikvhi.supabase.co`. Do not print secret key values.

Generate a production cron secret with:

```bash
openssl rand -base64 48
```

Generate production Web Push keys once with:

```bash
npx web-push generate-vapid-keys
```

## First HTTP start

Docker Engine with the Compose plugin must be installed first. From this directory:

```bash
docker compose --env-file .env.production config
docker compose --env-file .env.production build
docker compose --env-file .env.production up -d
docker compose ps
curl --fail http://127.0.0.1/api/health
docker compose logs --tail=100 app cron nginx
```

The `cron` service calls both protected maintenance routes once per minute. It is
not reachable from the public network. The app container is also private; only
Nginx publishes port 80 at this stage.

## DNS and HTTPS gate

Before production traffic:

1. Point the service domain A record to the Lighthouse public IPv4 address.
2. Confirm the record from Korea and mainland China.
3. Create the release-independent ACME webroot with
   `sudo install -d -m 0755 /opt/pass-on-english/shared/certbot/www`, then start
   the temporary HTTP configuration with
   `docker compose -f docker-compose.yml -f docker-compose.http.yml up -d nginx`.
   Issue the certificate with Certbot's webroot method for both the apex and
   `www` names, using `/opt/pass-on-english/shared/certbot/www` as the webroot.
4. Run the normal `docker compose up -d nginx` command to switch to
   `nginx-https.conf`. The final Compose file publishes 443 and mounts
   `/etc/letsencrypt` read-only.
5. Set `NEXT_PUBLIC_APP_URL=https://<production-domain>` and rebuild.
6. Confirm HTTP redirects to HTTPS and `/api/health` returns HTTP 200.
7. Confirm PWA installation and Web Push on the final HTTPS origin.

Certbot's systemd timer renews certificates automatically. Add a deploy hook in
`/etc/letsencrypt/renewal-hooks/deploy/` that runs `nginx -s reload` inside the
Compose Nginx service so a renewed certificate is picked up without downtime.
Install the included release-independent hook as a root-owned executable instead
of symlinking it to a commit-specific release directory:

```bash
sudo install -o root -g root -m 0755 reload-nginx-after-renewal.sh \
  /etc/letsencrypt/renewal-hooks/deploy/reload-pass-on-english-nginx
sudo certbot renew --dry-run
```

The renewal configuration's `webroot_path` and both entries in `webroot_map`
must remain `/opt/pass-on-english/shared/certbot/www`. Re-run the dry renewal
test after every change to the reverse proxy, certificate, or deployment paths.

The normal Compose configuration is the production HTTPS configuration. Use the
HTTP override only for initial certificate bootstrapping or recovery.

## Upgrade and rollback

Before each upgrade, take a Lighthouse snapshot and set a unique image tag:

```bash
APP_IMAGE_TAG=$(git rev-parse --short HEAD) docker compose --env-file .env.production build
APP_IMAGE_TAG=$(git rev-parse --short HEAD) docker compose --env-file .env.production up -d
```

Keep the preceding image tag until health, login, cron, student, teacher, and admin
smoke tests pass. Roll back by restoring that tag in `.env.production` and running
`docker compose up -d` again.

## Required post-start checks

- `/ko` and `/zh-CN` load over HTTPS
- Nginx logs contain no `upstream sent too big header`; the HTTPS config reserves
  response-header buffers for chunked Supabase SSR session cookies
- student, teacher, and admin login/authorization boundaries still pass
- student KST and teacher Manila time displays describe the same lesson instant
- cron logs show successful broadcast and enrollment-hold maintenance calls
- browser console has no errors on the three portals
- real access test succeeds from both Korea and mainland China
- Lighthouse traffic quota, CPU, memory, disk, and availability alerts are enabled
