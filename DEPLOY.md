# TaxPreparerTools deployment guide

## Current state / migration gate

The previous root-publish setup must be replaced, not merely hidden with robots.txt. This branch introduces an explicit reviewed manifest and a separate output directory. The repository itself is public: the build is not a way to make GitHub source private.

Do not merge or change the production build configuration until the installer has a verified external distribution URL and the preview is accepted. No external installer upload or hosting setting change is performed by these scripts.

## Preview (no credentials or downloads)

Use Node.js 22 and run `node scripts/build-public-site.cjs --preview`. Output is `public-dist`. The preview excludes the Windows executable and updater manifest, disables the converter download button, and sets noindex/disallow. Never use preview mode for a production deployment. It does not verify live third-party services.

## Production gate

The current Windows executable is 101,679,235 bytes, larger than the Cloudflare Pages 25 MiB single asset limit. The owner has explicitly chosen unsigned distribution for version 4.0.0. Publish only the exact approved binary as a GitHub release asset or on the approved downloads.taxpreparertools.com host (e.g. R2), after verifying version, byte length and SHA-256. Publisher authenticity is not established. The verified public GitHub asset is recorded in converter/latest.json. Run `node scripts/build-public-site.cjs --release`; the optional `CONVERTER_DOWNLOAD_URL` environment override must pass the same HTTPS and digest checks. The command first requires an explicit exact-binary approval matching converter/latest.json, then performs a full read-only streaming size and SHA-256 verification before generating the package. It fails closed on missing, inaccessible, unapproved or mismatched URL. It does not upload the executable or create a release.

Cloudflare Pages settings after verified acceptance:

- Repository: cpahyk/taxpreparertools; production branch main
- Framework: None; Node 22
- Build command: node scripts/build-public-site.cjs --release
- Output directory: public-dist
- Environment: optional CONVERTER_DOWNLOAD_URL (leave unset to use the verified manifest URL); Node 22

The build excludes internal docs, backend source, administration scripts, migrations, configuration and the oversized executable. The original installer URL is retained as a redirect; generated updater metadata points to the verified mirror. Netlify fallback uses the same gated build command. Do not use GitHub Pages main/root or the legacy deploy.sh script for production.

## Acceptance and rollback

Run `node scripts/check-public-build.cjs` and the existing GitHub validation suite. Verify the preview pages, all sitemap routes, HTTPS/canonical domains, mobile navigation, calculator interactions, login/recovery, PDF and AI pages, contact form and embed routes. Check HTTP status/headers for clean and .html URLs, including blocked administrative/backend paths. Ensure iframe embeds remain functional.

Verify the real installer download from the original stable URL, compare byte length and SHA-256, and verify the updater manifest and licensing (without modifying payment configuration). A SHA-256 check does not prove publisher authenticity or malware safety. Unsigned distribution is the owner's explicit choice; Windows warnings and organization security controls must remain intact.

Only then change production build settings and deploy the reviewed commit. Retain rollback to the previous verified deployment if a required workflow fails. Avoid deleting previous hosting configuration before acceptance.

Cloudflare Pages limits: https://developers.cloudflare.com/pages/platform/limits/


## Phase 11 acceptance additions

PR browser CI now requests every sitemap route and confirms selected internal and installer paths are excluded from the isolated preview. A throttled mobile Chromium sample reports LCP, observed layout shift, FCP, navigation timing and local request count; this is a local lab measurement, not field CWV or INP. The Windows publisher audit reads the existing executable's SHA-256 and Authenticode status without executing it. For unsigned mode the audit must report NotSigned, not Valid or another signature error. Signed mode still requires independent identity and timestamp verification.

After an approved production deployment, `node scripts/check-production-acceptance.cjs` runs read-only HTTPS requests to the public website, verifies sitemap and sensitive-page headers, checks blocked source routes, validates updater metadata and the stable installer redirect, then streams the approved mirror for SHA-256 and byte-length verification. No account sign-in, payment, form submission or document upload is performed. Do not run against a preview or treat a passing local preview as production approval.


## Unsigned distribution handoff (owner decision, Phase 17)

The owner has declined code signing for the current PDF to QBO Converter 4.0.0. scripts/installer-release-policy.json approves only that exact 101679235-byte artifact and SHA-256 a965438fa67b640a2e38c179a90a3764c2f326b537324b077d74d9de0397abc3 in unsigned mode. A new version or any byte change requires separate reviewed approval. Do not misrepresent the installer as signed or verified by a publisher; retain Windows protections. Run an appropriate malware scan and review the build provenance before distribution; the repository checks do not execute or scan the executable.

Phase 18: the actual v4.0.0 GitHub release is published at https://github.com/cpahyk/taxpreparertools/releases/tag/v4.0.0. Isolated release workflow 52469567592 verified the draft re-download and then the anonymous public HTTPS stream (exact size and SHA-256). The default asset URL is https://github.com/cpahyk/taxpreparertools/releases/download/v4.0.0/PDF_to_QBO_Converter.exe. Do not overwrite the release asset. Release builds still fail closed on unapproved, missing or mismatched hosting. The separate release branch was not merged into main; public website hosting settings have not been changed.

The alternative signed policy remains supported if the owner later chooses it; signed mode must use actual Valid Authenticode, timestamp, pinned publisher identity and exact artifact. Never store signing secrets in the repo.

Run `node scripts/check-release-package.cjs` to test the actual release build and canonical sitemap, sensitive-page policy, legacy redirect and installer metadata without deploying. Confirm Cloudflare Pages uses the isolated output directory before merging, and run the live acceptance script after production deployment.

## Phase 19 production baseline and deployment hold

Run `node scripts/check-production-acceptance.cjs --baseline` to collect current public HTTP statuses and candidate mismatches without failing solely because the prior version remains live. Optional PRODUCTION_AUDIT_OUTPUT writes a status-only JSON report; excluded path responses are never logged or stored. Default mode is strict and returns nonzero on any failed check. Baseline workflow is informational, not approval to merge. Before merge, confirm the public Cloudflare Pages project's build command and output directory in the dashboard; keep the existing Workers configuration and CPA portal unchanged. If the current project does not use public-dist, do not deploy from repository root. Retain previous deployment for rollback; rerun strict acceptance once the correct production build is live.

## Phase 20 — verified deployment archive

The read-only package workflow creates a nested `taxpreparertools-public-dist.zip` from the exact verified 116-file allowlist, with separate SHA256SUMS.txt and build-provenance.json recording each file digest and the checked-out commit. Download the workflow artifact, extract the outer artifact, verify the inner ZIP checksum, then extract only that inner ZIP into an empty directory. Do not upload the outer artifact, repository root, provenance or checksum files as website content. This workflow does not deploy or approve production. For the existing Git-integrated Pages project, prefer correcting build settings and deploying the reviewed commit; a manual Wrangler Pages deployment of the extracted folder is an alternative only after the existing project's name, production branch and deployment controls are confirmed. Run Wrangler from an empty working directory outside this repo to avoid picking up the unrelated AI Worker's wrangler.toml or functions. Keep Git auto-deploy configuration consistent to avoid a subsequent root publish. See https://developers.cloudflare.com/pages/configuration/git-integration/ and https://developers.cloudflare.com/pages/get-started/direct-upload/. No token is needed to create the ZIP; do not share Cloudflare credentials in chat.

## Phase 21 — Cloudflare Pages runtime validation

The static _headers rules previously repeated Cache-Control and Referrer-Policy under overlapping paths. Cloudflare documents comma-joining matching values (https://developers.cloudflare.com/pages/configuration/headers/); use ordered ! Header-Name detach before narrower overrides to prevent public/private cache conflicts and duplicated referrer policy. A pinned Wrangler Pages local-runtime job builds the production package, copies only public-dist into an isolated temporary directory, starts a loopback-only server and runs the strict acceptance audit with --local-pages. This tests actual local Pages routing/header behavior and external installer integrity, not Cloudflare account settings, DNS, edge cache, or a live deployment. No credentials or unrelated worker configuration used. Rebuild the archive after this header correction; older ZIP is superseded.

## Post-launch maintenance — production regression monitor

On 2026-12-29 PR #3 merged as 6eaac2ff51ed4b51b5756a22c9281d9c3c44398d. Static workflow 52543246004 and live smoke workflow 52545444265 passed; live acceptance reported 98/98 checks. The optional daily production-regression-monitor workflow runs the existing strict read-only acceptance script at 03:17 UTC (08:47 IST), records the status-only JSON report for 14 days and fails on regressions. GitHub scheduled runs may be delayed; this is a daily synthetic audit, not continuous uptime monitoring. Each audit downloads the approved approximately 97 MiB installer to verify its full SHA-256; it never executes it or submits forms, logs in, modifies records or deploys anything. The PR event tests the workflow using the current production base commit, not unmerged candidate expectations. Use GitHub Actions failure notifications to investigate failed scheduled runs; no automatic rollback or production changes are performed. GitHub scheduling and notifications depend on repository settings.

## AdSense verification-only readiness
The public site may apply to Google AdSense; approval is a Google decision. The tracked scripts/adsense-verification.json initially has publisherId null. Leave this unset until the owner provides the exact public publisher ID from their AdSense account (pub- followed by 16 digits). Never use sample IDs, an account password, or another seller's ID. A separately reviewed commit can set that ID. Release builds then generate the homepage google-adsense-account meta tag and matching root ads.txt DIRECT entry; preview builds always have no verification meta and no authorized seller. Source ads.txt remains the no-seller baseline. These changes do not load ad scripts, create an AdSense account, submit the application or enable revenue.
 
Owner workflow: https://www.google.com/adsense/ → Sites → add taxpreparertools.com → select meta-tag verification or ads.txt → verify the actual public homepage and ads.txt (including apex-domain reachability) → request review. Use the real publisher ID only. Official setup: https://support.google.com/adsense/answer/7584263 and https://support.google.com/adsense/answer/12171612.
 
Before enabling any advertising, review original article quality, publisher policy compliance, site identity and updated privacy disclosures. Configure a Google-certified CMP for EEA/UK/Swiss traffic as required and applicable regional privacy choices, with consent and opt-out tested. Official guidance: https://support.google.com/adsense/answer/13554116 and https://support.google.com/publisherpolicies/answer/10437794. A separate ad-serving PR must explicitly allowlist selected public editorial pages, keep Auto ads off initially, reserve layout space, avoid navigation/download/form controls, and test actual network requests and consent. No advertising on login, signup, dashboard, AI, PDF/financial data tools, payment/service conversion pages, embeds or the separate CPA portal. Do not click your own ads or buy incentivized traffic. CI currently blocks advertising script signatures in source and release output. Never relax these gates merely to pass site verification.
