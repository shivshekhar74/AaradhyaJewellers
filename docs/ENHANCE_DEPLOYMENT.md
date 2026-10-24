# Enhance Hosting: shravya.com

## Current readiness

The frontend builds to `dist` with `npm run build`. React Router uses
`BrowserRouter` and Vite uses its default root base `/`, appropriate for
`https://shravya.com/`. No UI or business logic changes are required.

The GitHub workflow `.github/workflows/deploy.yml` runs on pushes to `main`,
pull requests, and manual dispatch. It uses Node 22, `npm ci --include=dev`,
`npm test`, and `npm run build`, then uploads **only `dist/`** with a commit-specific
artifact name. Hidden files are included so `.htaccess` is retained.
It has read-only repository permissions and no hosting access.
GitHub Actions must be enabled in the repository; commit/push these changes only
when approved. The workflow has not yet been executed on GitHub.

**Deployment directory: UNCONFIRMED. SSH/SFTP access: UNVERIFIED.**
No server login, upload, deployment, or hosting settings change has been made.
No executable SSH/SFTP deployment job is enabled: it must be prepared only after
the directory and supported credentials have been verified.

Local verification: `npm ci --include=dev`, `npm run build`, and all six tests
passed with the installed Node 24.16.0. The generated entry assets, logo, copied
`.htaccess`, and absence of API/source environment files in `dist` were checked.
Node 22 is configured in CI and `.nvmrc`; a local Node 22 run could not be completed
in this environment. No TypeScript or build errors were found.
Live verification of shravya.com could not be completed: the local request could
not resolve the hostname, and the web fetch was unavailable. This does not
establish whether the public site's DNS is broken; verify from your network and
the hosting panel. Server rewrite/proxy behavior still requires production checks.

## Confirm these details in Enhance before uploading

1. Open the website that owns `shravya.com`. Record the primary domain, aliases,
   assigned server, active web server, and the document root for this exact domain.
   Ask hosting support for the absolute filesystem path **as seen by the website
   SSH user**, and the path visible inside SFTP (a chroot can change it).
   Do not assume `public_html`, `/var/www/html`, or the repository directory.
2. Check the existing port 3000 Node worker: record its working directory,
   startup command, purpose, and proxy path. A proxy for `/` can intercept the
   whole site, so uploading static files alone may have no visible effect.
   Do not stop it, change its port, or replace it without approval. A static
   website needs no Node listener. If the worker must continue serving `/`,
   separately plan how it will serve `dist` and apply SPA fallback; this repository
   does not contain such a server or an `npm start` script.
3. Verify DNS A/AAAA records and `www` if used point to the intended Enhance
   website, and that TLS covers the chosen hostname. Confirm the domain maps to
   the document root rather than another website, alias root, or old application.
4. Confirm SFTP/SSH availability, hostname, port, username, key authentication,
   and write permissions. Obtain the server's SSH host key/fingerprint from the
   provider through a trusted channel. Never paste private keys into chat.
5. With authorized read-only access, verify the remote path using `pwd`,
   `realpath`, and a directory listing (or SFTP `pwd`/`ls`). Reconcile this with the
   panel and provider; record ownership and any existing `index.php`, `index.html`,
   or `.htaccess`. Back up the existing website/configuration before an approved
   upload. Merging existing rewrite/proxy rules requires review.

Enhance GitHub Deploy's Repository/Branch/Deploy controls are not the GitHub Actions
artifact uploader. A source checkout does not imply that `npm ci` or the Vite build
has run, and `dist` is deliberately gitignored. Do not point the public document
root at the source repository or publish `.env`, `api/`, `.git`, or `node_modules`.

## Preserve the enquiry backend

The existing flow is:

`EnquiryForm → POST /api/enquiry → api/enquiry.ts on Vercel → Resend`

`api/enquiry.ts` is a Vercel Node function, not a static asset or a standalone
Node HTTP server. It is not emitted into `dist`. Installing Node on Enhance or
uploading the TypeScript file does not make this endpoint run. Resend must remain
server-side. The validation, honeypot, email templates, reply-to handling, and
frontend success/error behavior are preserved.

Preferred migration: keep the existing Vercel backend deployed and have hosting
support configure an **internal reverse proxy for `/api/enquiry`** on shravya.com
to the confirmed Vercel HTTPS endpoint. It must forward POST bodies, Content-Type,
methods, response status and JSON, use the upstream hostname for Host/TLS SNI,
verify the upstream TLS certificate, and bypass SPA fallback and caching.
Do not use a browser redirect. The upstream must be reachable without a Vercel
deployment protection login. No upstream hostname has been assumed here.
The same-origin proxy preserves the current frontend and avoids CORS changes.

Alternatively, a separately reviewed Node HTTP adapter could host this handler on
Enhance. It would need JSON parsing, the handler's response helpers, request size
limits, runtime dependencies and server environment variables. This is not provided
by the existing port 3000 worker unless its code explicitly implements it.

Backend-only settings, retained in Vercel (or the approved future backend):

| Setting | Purpose |
| --- | --- |
| `RESEND_API_KEY` | Existing Resend API key; never send to the browser |
| `ENQUIRY_TO_EMAIL` | Business recipient |
| `ENQUIRY_FROM_EMAIL` | Sender on the verified Resend sending domain |

These are **not required GitHub build secrets**. Never prefix them with `VITE_`
or place them in the workflow, frontend environment, artifact, or document root.
The current testing sender defaults to `onboarding@resend.dev`; use the existing
README's Vercel/Resend setup for recipient restrictions and verified sender setup.
The site is not functionally ready for launch until a real enquiry succeeds.

## Routing configuration

For Apache with `mod_rewrite` and appropriate overrides enabled, Vite copies
`public/.htaccess` to `dist/.htaccess`. It serves existing files, excludes `/api`,
`/assets`, and `/images` from fallback, and serves `index.html` for frontend routes.
The API exclusion does not implement a proxy: configure that independently first.
If Enhance uses LiteSpeed, have the provider verify rewrite compatibility and
override support. Merge with existing settings instead of overwriting blindly.

Nginx ignores `.htaccess`. Give hosting support
[`enhance-nginx.conf.example`](enhance-nginx.conf.example) to merge into the
existing virtual host, using the confirmed root and replacing the API 404 block
with the verified proxy. The example intentionally leaves the backend unavailable
until configured. Do not create duplicate `location /` blocks. Have support run
the web server's configuration validation before an approved reload.
`vercel.json` remains for Vercel; Enhance does not use it.

## Public build settings and assets

The workflow sets `VITE_SITE_URL=https://shravya.com/` for canonical links.
Optional GitHub repository **Variables** (not Secrets) are
`VITE_BUSINESS_EMAIL`, `VITE_BUSINESS_PHONE`, and `VITE_BUSINESS_HOURS`.
Blank values retain the current behavior. All `VITE_` values are public and are
embedded at build time; changing server environment variables after uploading
does not change the built frontend. Rebuild to change them.

For a local production build, set `VITE_SITE_URL=https://shravya.com/` in an ignored
`.env.production.local` or in the build environment. `.env.example` lists
`VITE_BUSINESS_ADDRESS` and `VITE_DIRECTIONS_URL`, but these are currently unused;
shop addresses and directions are defined in `src/data/business.ts`.

The local logo is served at `/images/aaradhya-logo.png`; Vite copies it from
`public/`. JS/CSS and lazy route chunks are built under `/assets/` with hashed
names. Root-relative URLs require deploying at the domain root, not a subfolder.
Product/editorial images use `images.unsplash.com`; fonts use Google Fonts.
They require external network access; they are not bundled or guaranteed by a
static upload. Check them in the production browser. Keep older hashed assets
during rollout so visitors with the previous page open can load lazy chunks.
Avoid long-lived caching for `index.html`; hashed assets can be cached long-term.

## Manual upload after approval

1. Build/test under Node 22 or download the successful commit's Actions artifact.
   Extract it locally and confirm `index.html`, `assets/`, `images/`, and
   `.htaccess` are present (enable hidden files in your SFTP client).
2. Obtain approval for the exact destination and the routing/backend changes.
3. Upload the **contents** of `dist`, not an enclosing `dist` directory, into the
   confirmed document root. Upload hashed assets/images first and `index.html`
   last; retain old assets. Do not use a destructive sync/delete. Resolve any old
   default index files and existing `.htaccess` deliberately with the provider.
4. Apply only the approved proxy/fallback settings; do not start Vite dev or
   preview as the production server, and do not reuse port 3000 blindly.
5. Purge the relevant CDN/page cache if present after verifying the new files.
   Keep the previous artifact/configuration for rollback.

## Optional future SSH/SFTP automation

Only after the access and path checks above, prepare a separate manual deployment
workflow. Use a protected GitHub Environment named `enhance-production`, restrict
it to the approved production branch, and require reviewer approval where the
repository's GitHub plan supports it. Do not deploy from pull requests. Review the
concrete upload workflow before enabling it.

Proposed environment Secrets (not currently referenced by the build workflow):

| Secret | Verified value required |
| --- | --- |
| `ENHANCE_SSH_HOST` | Provider-confirmed SSH/SFTP hostname |
| `ENHANCE_SSH_PORT` | Provider-confirmed port; do not assume 22 |
| `ENHANCE_SSH_USER` | Restricted website deployment user |
| `ENHANCE_SSH_PRIVATE_KEY` | Dedicated deployment key, public half authorized server-side |
| `ENHANCE_SSH_KNOWN_HOSTS` | Trusted host-key entry; nonstandard ports use `[host]:port` |
| `ENHANCE_DEPLOY_PATH` | Verified absolute SSH path, or verified SFTP path for SFTP-only access |

The future job should rebuild/test the approved revision or select its exact
successful artifact, fail on missing secrets or an empty/root destination, use
`StrictHostKeyChecking=yes` with the trusted known-hosts file, and a restricted
temporary private-key file removed on completion. Never use
`StrictHostKeyChecking=no`, an unverified `ssh-keyscan`, root login, passwords in
commands, or `rsync --delete`. Validate destination identity before writing;
upload assets before HTML and retain a rollback copy. SFTP-only accounts may not
support shell commands or rsync, so choose the transport only after verifying
capabilities. If key passphrases are required, plan secure agent/passphrase
handling separately; no password/passphrase workflow is assumed.

## Production verification checklist

- [ ] `https://shravya.com/` shows Aaradhya Jewellers, with valid TLS and the chosen
  canonical hostname. Verify DNS, proxy path, document root and cache if the old
  site still appears.
- [ ] Open and refresh `/jewellery`, `/jewellery/rings`, `/collections`,
  `/collections/traditional-gold`, `/bridal`, `/product/royal-kundan-necklace`,
  `/about`, `/contact`, `/enquiry`, `/privacy-policy`, and `/terms` directly.
- [ ] Confirm navigation, query filtering, product details and enquiry modals
  behave as before on desktop and mobile.
- [ ] Network panel: JS/CSS return correct content types with no 404s or HTML
  substituted for scripts; `/images/aaradhya-logo.png` loads; external images/fonts
  load; no mixed content. A missing `/assets/missing.js` returns 404, not SPA HTML.
- [ ] `GET /api/enquiry` returns JSON 405 from the backend, not the homepage;
  an unknown `/api/...` returns 404 rather than SPA HTML.
- [ ] Submit a real product enquiry and a general enquiry using your own details.
  Confirm JSON success, inbox/spam delivery, product metadata, selected interests,
  and customer reply-to. Confirm failure leaves entered details available to retry.
- [ ] Inspect browser source/network for accidental secrets; confirm `.env` and
  repository files are not exposed. Verify canonical links use shravya.com.
- [ ] Record the deployed commit/artifact, destination, settings and rollback copy.

## References

- [Enhance Git Deploy](https://enhance.com/docs/github-deploy/)
- [Enhance Node.js proxy and worker settings](https://enhance.com/docs/website-tools/nodejs)
- [Enhance Nginx virtual host configuration](https://enhance.com/docs/application-role/nginx)
- [Nginx static files and try_files](https://docs.nginx.com/nginx/admin-guide/web-server/serving-static-content/)
- [GitHub artifact options](https://github.com/actions/upload-artifact)
