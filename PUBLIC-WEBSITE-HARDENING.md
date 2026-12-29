# Public website hardening — phase 1

Draft changes only; no production merge/deploy.

- PDF Insights: pinned PDF.js 6.5.438 module and matching worker, evaluation disabled, lazy PDF load, input/page size bounds, task cleanup, no silent first-page OCR on multi-page scans. Text layer completeness and browser compatibility still require real PDF fixtures; no guarantee every transaction was extracted. Deposit figure relabeled as a heuristic, not revenue.
- AI assistant: untrusted input/output rendered as text, no HTML rendering, stale demonstration answers removed, URL questions are prefilled only, new chat aborts outstanding request and clears history, request size and history bounded; AI service disclosure. No Worker deployment, server-side prompt or provider changes.
- Homepage: temporarily paused embedded GA/GTM/Clarity code, pending reviewed consent configuration; no analytics account settings changed. Privacy notice is proposed and requires owner/legal review. Public site privacy disclosures distinguish AI, enquiry, payment, lookup and browser processing. Other pages and third-party runtime tracking still require verification.
- Source and synthetic DOM security regression checks in existing CI. Browser and real document tests remain required. PDF.js upstream advisory https://github.com/advisories/GHSA-wgrm-67xf-hhpq; current stable https://mozilla.github.io/pdf.js/getting_started/.
- Next: safe public build allowlist and installer hosting, actual browser tests, tax correctness and homepage/tool registry. Existing payment and portal configurations unchanged.


## Phase 2 — isolated deployment candidate

Phase 1 CI passed (run 52453918834). Explicit public manifest and isolated public-dist build; no backend/admin/migrations/internal docs/installer binary. Release build fails closed until a real approved external installer URL downloads and matches the existing size and SHA-256; preserves the legacy route through redirect and updates generated metadata. Preview excludes updater manifest and download action and disallows indexing. Netlify candidate configured for gated build; Cloudflare dashboard untouched. Added focused security headers for AI/PDF pages and safer Windows warning. Existing repository is public and source confidentiality is not guaranteed by asset exclusion. No release exists yet, no hosting URL verified, and no provider or production settings changed. CI and real-browser acceptance required. Do not merge before production build settings and verified installer distribution are coordinated.


## Phase 3 — homepage functionality

Phase 2 static validation passed (52454463116). Removed duplicate QBI directory entry; 53 roadmap entries, 30 available. Homepage now contains 30 crawlable static links generated from the available directory rows, with automated consistency check; no misleading roadmap links. Search accepts both parameters. Corrected quick-estimator scope and invalid inputs; calendar badges use US Eastern calendar dates and hide expired entries; replaced unimplemented newsletter CTA. Converted contact card into actual form, retained exact Formspree destination and topic preselection, added timeout. Regression tests cover directory, quick estimate, calendar and form wiring. Browser acceptance and actual contact delivery remain unverified. Tax calculations outside homepage not yet reviewed/fixed. No production deployment.
