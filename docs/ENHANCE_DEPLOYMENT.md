# Enhance Hosting: shravya.com

## Current readiness

The frontend builds to `dist` with `npm run build`. React Router uses
`BrowserRouter` and Vite uses its default root base `/`, appropriate for
`https://shravya.com/`. No UI or business logic changes are required.

The GitHub workflow `.github/workflows/deploy.yml` builds on pushes to `main`,
pull requests, and manual dispatch. `main` is the checked-out branch tracking
`origin/main`. It uses Node 22, `npm ci --include=dev`, `npm test`, and
`npm run build`, verifies `dist/index.html`, and uploads a commit-specific artifact.
The deployment job downloads that exact artifact and uses rsync over key-authenticated
SSH. Pull requests and manual runs on other branches cannot deploy.

**Deployment directory: UNCONFIRMED. SSH access: UNVERIFIED.** No connection to
production, hosting change, deployment, or push was performed for this update.
The job is disabled until the repository Variable `ENHANCE_DEPLOYMENT_ENABLED`
is set to the exact value `true` after setup and approval. This must be a repository
Variable because the job's condition is evaluated before environment secrets are
available. Missing secrets or failed remote verification stop deployment.

The production environment is `enhance-production`. Configure its branch restriction
and reviewer rules before enabling deployment. If approval is required for each
release, retain required reviewers; otherwise, enabling the variable after approval
allows future pushes to `main` to deploy automatically. GitHub plan/repository
visibility can limit environment protection features.

The SSH transport requires remote shell access, Bash, `realpath`, `find`, and rsync
with `--protect-args` support on the server, plus key authentication. An SFTP-only
account cannot run this workflow; ask your provider to enable restricted website
SSH/rsync access. No shell/password workaround is enabled.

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

## Step-by-step automatic deployment setup

1. Complete the Enhance checks above and obtain approval for the exact destination,
   routing changes, and automatic deployment. Back up the existing files and server
   configuration outside the document root. No path is supplied or guessed here.
2. Confirm the **canonical absolute SSH filesystem path** with the provider using
   `realpath`. Use that exact path without a trailing slash in the deployment secret.
   The script rejects root/common parent directories, the SSH user's home directory,
   paths with spaces/metacharacters, noncanonical paths, and symlinks anywhere under
   the target. Ask support to resolve incompatible layouts rather than bypass checks.
3. After verifying that this physical directory is the document root for shravya.com,
   have the administrator create `.aaradhya-deploy-target` **inside that directory**,
   with exactly `shravya.com` followed by an optional newline. Do not create the
   marker in an unverified path just to make the job pass. It is an identity check,
   not a credential. The workflow never creates a remote directory or marker.
4. Have support install/merge SPA fallback and the `/api/enquiry` proxy. For Apache,
   use `dist/.htaccess` as the reference; for Nginx, use the example above. The SSH
   upload deliberately **excludes `.htaccess`**, preserving host-managed redirects,
   proxy rules, and security settings. This one-time setup must be verified before
   enabling the job. The artifact still includes `.htaccess` for review/manual setup.
5. Create a dedicated website deployment SSH key and authorize the public half for
   the restricted website user. Do not use root. The supplied script uses an
   unencrypted private key stored only as a GitHub Secret, with no password prompts;
   passphrase-protected keys would require a separately reviewed agent setup.
   Obtain trusted SSH host keys from the provider; do not trust an unauthenticated
   `ssh-keyscan` result or disable host checking.
6. GitHub → repository Settings → Environments → create `enhance-production`.
   Restrict deployment branches to `main`; configure required reviewers if desired
   and supported by your plan. Add the environment Secrets below.
7. Set optional public repository Variables described above. Leave the repository
   Variable `ENHANCE_DEPLOYMENT_ENABLED` unset/false until approval to activate.
   Commit/push the reviewed changes only after approval. With the variable disabled,
   pushes still build/test and upload an artifact without accessing production.
8. After approval, set `ENHANCE_DEPLOYMENT_ENABLED=true`. Use Actions →
   **Build and deploy production** → **Run workflow** → select `main` for the first
   deployment. Future pushes to `main` deploy after tests/build and any configured
   environment review. `workflow_dispatch` on another branch builds only.
9. Complete the verification checklist below. Setting the enable variable back to
   `false` disables future deployment jobs; cancel any already-running job separately.
   Do not leave an older run awaiting approval if a newer release supersedes it.

Required `enhance-production` environment Secrets:

| Secret | Value |
| --- | --- |
| `ENHANCE_SSH_HOST` | Provider-confirmed SSH hostname or IP, without a protocol |
| `ENHANCE_SSH_PORT` | Confirmed numeric SSH port; never assumed |
| `ENHANCE_SSH_USER` | Restricted website SSH user |
| `ENHANCE_SSH_PRIVATE_KEY` | Full dedicated private key, including header/footer and actual newlines |
| `ENHANCE_SSH_KNOWN_HOSTS` | Trusted known-hosts entries; nonstandard ports use `[host]:port` |
| `ENHANCE_DEPLOY_PATH` | Provider-confirmed canonical absolute SSH document root, no trailing slash |

Resend variables belong on the backend and are not needed in GitHub for this build.
Do not put credentials in repository Variables, workflow inputs, source, or chat.

### Transfer behavior and recovery

`scripts/deploy-enhance.sh` verifies required settings, local build files, SSH host
identity, remote rsync availability, path canonicalization, permissions, and the
remote domain marker **before uploading**. It refuses symbolic links under the
remote target to avoid writing through them. The target must be dedicated to this
site and must not be modified by another deployment process during a release.
Turn off competing Enhance GitHub Deploy automation after approval if it writes to
this same directory.

SSH is noninteractive, uses strict known-host verification, and never prints
credentials or connection/path values. Temporary local key/config files are
restricted and removed on normal completion or script failure. Low-level diagnostic
output stays in temporary files and is removed too; failures give generic guidance.
Use provider-assisted diagnostics rather than enabling shell tracing with secrets.

Rsync transfers only the built `dist` contents, excluding host-managed `.htaccess`.
It uses checksums, retains old remote files/assets, and has no `--delete` option.
Existing files with matching names (including the logo and `index.html`) are updated;
no unrelated files are pruned. Assets transfer successfully before HTML is published.
Deployment runs are serialized and running uploads are not canceled by newer pushes.
This is not a transaction across every file: an interrupted upload may update some
assets while retaining old HTML. Old hashed assets remain available for open clients.

Resolve any default `index.php` or other old landing page through separately approved
hosting configuration; this workflow does not delete it. Verify `index.html` has
precedence. For rollback, rerun a reviewed previous revision through a controlled
release on `main`, or restore the prior artifact/configuration manually with approval.
Automatic rollback and automatic production email tests are not performed.
Retain previous artifacts and an external backup. Any future cleanup of old files
requires explicit deletion approval.

## Production verification checklist

Local validation for this update: the production build and all 11 tests passed
using the installed Node 24.16.0. Five deployment tests use a local simulated SSH
endpoint and transfer stub; they make no network connections. They cover invalid
credentials/paths, missing or wrong domain markers, remote symlinks, transfer order,
preservation of configuration/files, and failure before publishing HTML. Workflow
YAML and Bash syntax checks also passed. CI uses Node 22 as required; a local
Node 22 run and a real Enhance transfer remain unverified. The generated entry
assets, logo, and `.htaccess` reference are present in `dist`.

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
