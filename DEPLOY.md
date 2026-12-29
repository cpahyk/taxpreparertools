# TaxPreparerTools deployment guide

## Current state / migration gate

The previous root-publish setup must be replaced, not merely hidden with robots.txt. This branch introduces an explicit reviewed manifest and a separate output directory. The repository itself is public: the build is not a way to make GitHub source private.

Do not merge or change the production build configuration until the installer has a verified external distribution URL and the preview is accepted. No external installer upload or hosting setting change is performed by these scripts.

## Preview (no credentials or downloads)

Use Node.js 22 and run `node scripts/build-public-site.cjs --preview`. Output is `public-dist`. The preview excludes the Windows executable and updater manifest, disables the converter download button, and sets noindex/disallow. Never use preview mode for a production deployment. It does not verify live third-party services.

## Production gate

The current Windows executable is 101,679,235 bytes, larger than the Cloudflare Pages 25 MiB single asset limit. Publish the exact signed and reviewed binary as a GitHub release asset or on the approved downloads.taxpreparertools.com host (e.g. R2), after verifying publisher and SHA-256. Obtain the real public HTTPS URL, configure `CONVERTER_DOWNLOAD_URL` in the hosting build environment, and run `node scripts/build-public-site.cjs --release`. The command first requires an explicit reviewed publisher approval matching converter/latest.json, then performs a full read-only streaming size and SHA-256 verification before generating the package. It fails closed on missing, inaccessible, unapproved or mismatched URL. It does not upload the executable or create a release.

Cloudflare Pages settings after verified acceptance:

- Repository: cpahyk/taxpreparertools; production branch main
- Framework: None; Node 22
- Build command: node scripts/build-public-site.cjs --release
- Output directory: public-dist
- Environment: CONVERTER_DOWNLOAD_URL (verified actual release URL)

The build excludes internal docs, backend source, administration scripts, migrations, configuration and the oversized executable. The original installer URL is retained as a redirect; generated updater metadata points to the verified mirror. Netlify fallback uses the same gated build command. Do not use GitHub Pages main/root or the legacy deploy.sh script for production.

## Acceptance and rollback

Run `node scripts/check-public-build.cjs` and the existing GitHub validation suite. Verify the preview pages, all sitemap routes, HTTPS/canonical domains, mobile navigation, calculator interactions, login/recovery, PDF and AI pages, contact form and embed routes. Check HTTP status/headers for clean and .html URLs, including blocked administrative/backend paths. Ensure iframe embeds remain functional.

Verify the real installer download from the original stable URL, compare byte length and SHA-256, and verify the updater manifest and licensing (without modifying payment configuration). A SHA-256 check does not prove publisher authenticity; use Windows code signing and publisher verification separately.

Only then change production build settings and deploy the reviewed commit. Retain rollback to the previous verified deployment if a required workflow fails. Avoid deleting previous hosting configuration before acceptance.

Cloudflare Pages limits: https://developers.cloudflare.com/pages/platform/limits/


## Phase 11 acceptance additions

PR browser CI now requests every sitemap route and confirms selected internal and installer paths are excluded from the isolated preview. A throttled mobile Chromium sample reports LCP, observed layout shift, FCP, navigation timing and local request count; this is a local lab measurement, not field CWV or INP. The Windows publisher audit reads the existing executable's SHA-256 and Authenticode status without executing it. A valid signature alone does not identify the intended publisher: confirm the signer thumbprint and certificate owner independently before publishing.

After an approved production deployment, `node scripts/check-production-acceptance.cjs` runs read-only HTTPS requests to the public website, verifies sitemap and sensitive-page headers, checks blocked source routes, validates updater metadata and the stable installer redirect, then streams the approved mirror for SHA-256 and byte-length verification. No account sign-in, payment, form submission or document upload is performed. Do not run against a preview or treat a passing local preview as production approval.


## Required installer signing and distribution handoff

The existing 4.0.0 installer was repeatedly reported as NotSigned by Windows CI. Do not publish it as a verified release. The release owner must sign the intended binary using a trusted publisher code-signing certificate and trusted timestamp service in a controlled signing environment. Do not place signing keys, PFX passwords or tokens in the repository or share them in chat.

1. On the authorized Windows signing host, sign the reviewed binary (using the organization's approved signing tool and certificate). Run Get-AuthenticodeSignature and confirm Status=Valid, verify the expected publisher subject and certificate thumbprint independently, and verify the timestamp. Signing changes the binary bytes; the old SHA-256 and size will no longer identify the signed release.
2. Use Get-FileHash -Algorithm SHA256 and Get-Item on the exact signed release file. Review the new version/build metadata and update converter/latest.json and the tracked installer together. Re-run source hash and Windows publisher CI. Do not sign or execute the existing binary merely because its old hash matches.
3. Only after publisher identity and all release gates pass, upload the exact signed artifact to the approved GitHub release or downloads host. Configure the resulting verified HTTPS URL as CONVERTER_DOWNLOAD_URL and run the gated release build. Verify the full streamed bytes and stable redirect before approving rollout. No automatic credential creation, upload, or production deployment is performed by this checklist.

The policy file scripts/installer-release-policy.json deliberately starts with null approval fields. The release owner must independently verify the signed artifact and approve the exact publisher subject, Windows certificate thumbprint, version and SHA-256 in a reviewed commit. The Windows audit checks actual Authenticode validity, the timestamp certificate, identity and digest. The release builder checks approval metadata before any mirror request. This is a fail-closed release approval mechanism, not a substitute for Windows signature verification or branch protection; require successful publisher CI on the approved commit before merging. Preview builds remain available and do not publish the installer.
