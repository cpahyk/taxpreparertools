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


## Phase 4 — tax planning correctness

Phase 3 passed CI (52454914383). Added shared pure planning math for Schedule SE, Form 8959, prior/current estimated tax targets and standard preferential capital-gain stacking. Quarterly 2026 bracket and deduction data corrected; MFS $75k threshold, 90% projection, $1k exception, June 15 dates, conditional eligibility. SE repaired literal $1 status selector, regular-method $400 threshold and separate SE Medicare component. Federal separates wage/SE Additional Medicare and regular SE, limits nonrefundable credits to income tax, adds simplified preferential gains, labels quarterly output not safe harbor. Explicit limits: one earner, W-2 boxes 1/3/5 assumed equal in estimates (actual wages may differ), no spouse wages for SE, no special gains/losses, NIIT/AMT/QBI/refundable credits or special deduction rules. Additional Medicare withholding not separately estimated. Tests of shared formulas and source checks; browser integration and expert validation pending. IRS references https://www.irs.gov/irb/2025-45_IRB https://www.irs.gov/irb/2024-45_IRB https://www.irs.gov/publications/p505 https://www.irs.gov/instructions/i1040sse https://www.irs.gov/instructions/i8959. No production changes. Full 2027 calendar and remaining calculator audits separate.


## Phase 5 — filing calendar and 2027 planning data

Phase 4 CI passed (52455683917). Added 2027 individual brackets, standard deductions and preferential gain thresholds from IRS Rev. Proc. 2026-35, SSA wage base $192,300, AMT reference and statutory 1% annual SALT cap/threshold increase; 2026 remains default on income and SE estimators. 2027 calendar defaults to the upcoming filing season and includes general calendar-year due dates, updated static reference, 2027 year selector, date-only Eastern status arithmetic and UTC ICS end dates. Includes Jan 18 2028 Q4 projection subject to guidance. Calendar is key dates only, not all payroll deposit deadlines. Sources https://www.irs.gov/irb/2026-48_irb https://www.irs.gov/publications/p509 https://www.ssa.gov/oact/cola/cbb.html https://www.fincen.gov/news/news-releases/new-due-date-fbars-0. Other 2027 calculators remain separate. Regression tests added; no deployment.

Follow-up: federal estimator illustrative quarterly labels now follow selected tax year, including projected January 2028 date; regression added. No actual payment scheduling.


## Phase 6 — QBI and family-credit accuracy

Phase 5 passed CI (52456311917). QBI single-business estimator applies SSTB inclusion and wage/UBIA phased reduction together, correct 2026 MFS threshold, and separate active-QBI minimum using draft 2026 Form 8995-A lines 39–41. No minimum for excluded SSTB income; eligible active income and material participation required. Final form review remains required. Schedule 8812 TY2025 estimates now use combined line 14 and line 17, optional verified Part II-B line 25 for 3+ children, Form 2555 ACTC exclusion; no invented proportional allocation. EITC TY2026 uses minimum of earned-income phase-in and reduced maximum, including when AGI exceeds wages; explicit eligibility/table approximation limits. New regression cases. Sources: https://www.irs.gov/irb/2025-45_IRB https://www.irs.gov/pub/irs-dft/i8995a--dft.pdf https://www.irs.gov/pub/irs-prior/f1040s8--2025.pdf https://www.irs.gov/instructions/i1040s8. No live deployment; depreciation, AMT, new deductions and browser testing still outstanding.


## Phase 7 — depreciation, AMT and Schedule 1-A

Phase 6 passed CI (52456804474). Depreciation uses formula-based ordinary GDS schedules (no IRS percentage-table rounding), actual half-year/mid-quarter/mid-month selection, selected service month, acquisition-based legacy/new bonus and 2025 transition election, explicit verified allowable section 179 input, annual maximum guard and real-property restriction. 2026 added; 2023–2026 only; no listed property, vehicles subject to passenger-auto limits, short years, carryover, dispositions, or special property. Section 179 taxable income and aggregate investment limits must be independently applied. AMT uses 2025/2026 ordinary rates and exemption phaseout, standard and senior deduction addbacks, MFS high-income addition; no preferential rates, FTC, kiddie tax or foreign exclusion. 2026 draft instructions and final form should be reconciled before filing. Schedule 1-A tips/overtime preserve correct floor, vehicle interest preserves ceiling, eligibility confirmation and MFS handling added, corrected after-AGI language. Tests are synthetic, browser acceptance and specialist review still required. Sources https://www.irs.gov/publications/p946 https://www.irs.gov/instructions/i6251 https://www.irs.gov/irb/2025-45_IRB https://www.irs.gov/newsroom/schedule-1-a-additional-deductions-what-to-know-about-the-new-form . No production deployment.


## Phase 8 — professional homepage redesign

Phase 7 CI failed at the text regression because car-loan structured data and table retained two above-the-line phrases; fixed both. Redesigned homepage around individual/business tax, outsourced CPA support, client portal and financial software. Added clear separate sign-ins, consultation/demo topic-prefill links, compact light two-column hero with mobile stack, service cards, crawlable existing tools preserved, tax reference promotions moved below tools, skip link and keyboard/mobile menu handling. All commercial landing links retained. No invented testimonials, promises, new prices or changes to billing. Source assertions added; actual visual/mobile/accessibility browser testing and production deployment remain required. No production changes.


## Phase 9 — actual browser acceptance

Phase 8 passed full static CI (52457940575). Manual inspection found an accidental missing depreciation UI calc/toggle function despite passing formula tests. Restored one of each, safe text-node schedule rendering, empty basis/use validation, and regression assertions. Added dedicated PR Chromium workflow with pinned Playwright and axe, local allowlisted preview, external network blocked, synthetic contact interception (no real delivery), desktop/tablet/mobile widths 1440/820/390/320, keyboard menu, search, homepage filters, tax calculators and calendar interaction. Screenshots and axe findings are artifacts; accessibility findings are reported, not claimed as certification. External fonts, AI/PDF libraries, authentication, installer, and real contact delivery deliberately not tested. Production hosting untouched. Browser CI must pass before asserting acceptance.


## Phase 10 — browser runner and accessibility

The initial browser workflow failed before launching because ubuntu-latest moved to 26.04; pinned Ubuntu 24.04. Commit 3c5100c passed 16 browser scenarios; axe found one serious keyboard accessibility issue on the mobile audience carousel. Commit 92d2830 changed the carousel to responsive cards, improved tablet grid, removed homepage external fonts, updated revised sitemap dates and made serious/critical axe findings fail CI. Static run 52460224242 and Chromium run 52460224241 passed. No production changes. Field performance, publisher authenticity, external installer and real service acceptance remain gated.

## Phase 11 — expanded acceptance and installer provenance

Added local HTTP sitemap/excluded route checks, throttled mobile lab metrics, updated outdated smoke assertions, production read-only integrity checks, tracked installer digest validation and separate Windows publisher audit. No executable execution, release upload or production change. New CI results pending at commit creation.


## Phase 12 — public integration regressions

Phase 11 browser run 52460817806 passed 18 checks, all 67 sitemap routes and 10 excluded paths; five axe audits found zero violations. Mobile lab LCP 816 ms, observed layout shift 0, FCP 816 ms, load 866 ms (isolated local profile only). Static validation 52460818075 passed. Windows audit 52460817987 verified size/digest but reported NotSigned: no installer publication. Replaced PDF transaction description HTML sink with text nodes (defense in depth; existing parser already strips angle brackets, so exploitability was not established) and removal of extracted DOM data on reset/new file, keyboard file selection, and AI conversation context reset. Public website auth handles absent CDN SDK gracefully, hidden forms are actually hidden, and delayed social settings do not reveal controls during recovery. Added synthetic browser tests for missing/mocked auth SDK, mocked AI responses, and mocked PDF text extraction. No real user, document, email, or service call; real PDF/OCR library compatibility and real provider acceptance remain required. No production changes.


## Phase 13 — real PDF library and mobile access

Phase 12 static 52461641929 and Chromium 52461641877 passed 22 scenarios, zero page errors, five axe audits without findings; isolated mobile LCP 784 ms and observed layout shift 0. Publisher audit remains failed. Added real generated PDF fixtures using exact versioned CDN PDF.js and worker bytes served locally, including single/multi-page, missing text layer and 51-page rejection. Test-only URLs never enter production package. Added mobile New Conversation, keyboard-native starter buttons, example questions clearly distinguished from saved history, and additional mobile axe baselines (report-only for newly audited pages; original serious/critical gate unchanged). Replaced unsubstantiated PDF marketing statistics and credit-rating language with limited check descriptions. New CI results pending. Actual OCR, provider transactions, and production distribution still unverified. No production changes.


## Phase 14 — accessibility remediation

Phase 13 static 52462297794 and Chromium 52462297801 passed 25 scenarios, zero page errors, 67 sitemap routes and 10 excluded paths. Actual PDF.js single/multi-page extraction, reconciliation, missing text layer and page limit passed. Local mobile LCP 824 ms; observed layout shift 0. Artifact 18119448506 contained 13 audits, five serious rule findings across 19 reported nodes: PDF results, AI assistant, tools, PDF converter and signup. Targeted contrast and underline fixes; all 13 audits now gate serious/critical findings, and six additional mobile routes check document overflow. PDF.js test downloads now fail closed on any change to the observed Phase 13 hashes. New CI pending. Actual OCR and publisher signing remain unverified/blocked. No production change.

Phase 14 OCR extension: pinned explicit upstream Tesseract 4.1.1 default worker, core 4.0.4 and English training-data path in public PDF Insights. Chromium fixture test serves those downloaded assets from a test-only local route, generates PNG raster and image-only PDF with no text layer, checks three transactions and reconciliation; no taxpayer data. OCR asset SHA-256s logged (not yet approved/pinned); CI result pending at commit creation. OCR compatibility remains unverified until the run passes.

Phase 14 intermediate verification: static 52463516113 passed; browser 52463516199 passed all 25 functional checks but failed the new accessibility gate. Artifact 18120212412 confirms 12/13 audits clear, with the shared theme overriding PDF score text color. Added a scoped higher-specificity color declaration; verification pending. No gate bypass.


## Phase 15 — OCR diagnostics and dependency integrity

Static 52463880891 passed; browser 52463880873 verified all 13 axe audits have zero findings and 25/26 functional scenarios passed. Artifact 18121080845 records zero uncaught page errors; local mobile LCP 752 ms, observed layout shift 0. OCR failed on a generated fixture with the general document error; root cause not yet established. Added test-only error/progress/request diagnostics and direct same-origin worker mode (production worker settings unchanged), and fail-closed hashes for all seven previously observed OCR test assets. Signature audit 52463880961 remains failed. No production deployment or sensitive data used.

Phase 15 diagnostic run 52465302046: checksum gate passed, actual PNG OCR passed (three rows and reconciliation). Image-only PDF failed before Tesseract invocation. PDF.js 6.5.438 upstream exposes disableWorkerRendering and a canvas-based render interface; use explicit main-thread rendering only for the raster path, with a white background and canvas-only API. Additional synthetic-only exceptions distinguish PDF extraction and rendering. This is a targeted compatibility change, not yet a confirmed root-cause fix; new browser CI pending. Production worker configuration and unrelated pages unchanged.


## Phase 16 — confirmed browser compatibility error

Browser run 52465599881 confirmed PNG OCR and 13 clear axe audits, but PDF rasterization threw TypeError: this[#Wa].getOrInsertComputed is not a function. Static run 52465599884 passed. PDF.js documents its legacy bundle for older-browser compatibility (https://github.com/mozilla/pdf.js/wiki/Frequently-Asked-Questions#faq-support); MDN identifies collection upsert as Baseline 2026. Switched both display and worker to the official same-version 6.5.438 legacy distribution on jsDelivr; no version downgrade, no relaxation of document limits or existing security settings. CI downloads exact npm package and checks CDN bytes against the npm-integrity-verified tarball, logs new bundle hashes for explicit pinning after verification; seven OCR checksum gates retained. The previous modern-bundle checksums apply only to that build, not these new assets. Browser 1.56.1 remains unchanged to exercise compatibility. New CI pending; no production changes.

Phase 16 installer gate: prior build checked remote digest but had no explicit publisher-approval requirement. Added a private-to-build policy (not in public manifest), initially null; both release build and production acceptance fail before external requests until exact signed version/digest and publisher identity are reviewed. Windows audit validates actual signature, timestamp certificate and the pinned subject/thumbprint. Synthetic policy regressions check missing/invalid/stale approval and verify no release output without approval. No signer identity assumed, no binary/metadata modifications, no release publication.

Phase 16 verification: static 52466540661 and Chromium 52466540658 passed on commit 3a6eaea. All 26 scenarios, 13 axe audits with zero findings, 67 sitemap routes, real text PDFs, actual PNG and image-only PDF OCR and reconciliation passed. Chromium 141.0.7390.37 lacked native collection upsert before importing the legacy bundle. Mobile LCP 796 ms, observed layout shift 0, load 875 ms (isolated local lab). Both legacy files matched the exact npm distribution; now enforce their observed SHA-256 values, preserving all seven OCR asset checks. Artifact 18121652797. Actual OCR tests use same-origin fixture assets, not production CDN/worker routing. The new publisher approval gate and hash pin changes require fresh CI; current unsigned installer and production deployment remain blocked.


## Phase 17 — owner-selected unsigned distribution

Owner explicitly declined code signing for the PDF to QBO Converter. On da44f40, static 52466835406 and browser 52466835401 passed; all 26 tests and 13 axe audits clear, real PNG and scanned PDF OCR passed; local LCP 824 ms, observed shift 0. Replaced prior mandatory signer gate with exact-version, size and SHA-256 release policy supporting explicit unsigned mode, approved only the existing 4.0.0 binary. Restored malformed Windows workflow YAML from Phase 16; Windows audit requires actual NotSigned in unsigned mode, rejects mismatches and does not claim publisher authenticity. Signed mode retains stricter identity/timestamp checks. Public download copy explicitly discloses unsigned status, checksum limits and policy restrictions. No file bytes, payments, licensing or updater schema changed. No malware scan or external release upload performed; external hosting and production acceptance remain blocked. New CI pending.


## Phase 18 — verified external installer distribution

On beb93cb all three CI workflows passed (static 52467500373, Windows 52467500305, Chromium 52467500354). Dedicated release branch release/converter-v4-0-0 commit 211ccdc published the already tracked, unchanged unsigned 4.0.0 executable with a SHA256SUMS.txt asset. Workflow 52469567592 / job 162317689661 completed successfully, independently verifying draft and anonymous public downloads. GitHub release API reports published v4.0.0, exact 101679235-byte asset and matching sha256:a965438fa67b640a2e38c179a90a3764c2f326b537324b077d74d9de0397abc3. Release tag targets the existing main commit containing identical binary bytes, not the unmerged PR. No binary execution or malware scan. Candidate manifest now records actual verified URL; production builder uses it by default, still validates complete download and exact approval on every release build. New release-package test verifies the full allowlist, canonical sitemap and safe redirects/headers. New CI pending; Cloudflare production configuration and live acceptance not performed. No portal or payment changes.


## Phase 19 — read-only production baseline

Candidate ef5e600 passed static 52469894845, Windows audit 52469894847, Chromium 52469894867. GitHub reports mergeable draft PR. Cloudflare control-plane access unavailable; browser tab connector also unavailable. Reworked production acceptance to report every candidate URL and security check, rather than abort at first mismatch; added baseline-only read-only PR workflow and status-only artifact (no excluded-response content, no submissions). Default mode still fails on any mismatch. Current website not deployed by this change; verify build/output configuration before merging. New CI and baseline pending.


## Phase 20 — isolated production deployment archive

Commit 5451d0b: static 52470676019, Windows 52470676075 and Chromium 52470676015 all passed. Production baseline 52470676199 found 74/90 passed, 16 failures (older homepage, 8 missing sensitive noindex headers, 4 internal paths HTTP 200, 3 installer live routing failures). Public crawl still shows previous homepage. Added explicit --keep mode to full release-package verification, retaining output only on success, and an isolated read-only archive workflow that includes exactly the allowlisted static files, rechecks ZIP contents and per-file SHA-256, and publishes separate provenance and checksum. No credentials, code signing, portal modifications or production deployment. Cloudflare Pages build settings remain unverified; keep PR draft until verified. New CI pending.


## Phase 21 — actual local Pages runtime and overlapping header fix

All five workflows on 175bcc0 completed successfully; production baseline still 74/90. Cloudflare documents ordered overlapping header rules and comma-joined duplicate values, so the prior global cache/referrer policy could conflict with narrower private/no-store and asset policies. Added detach statements before narrower overrides. Acceptance now checks private/no-store with no public/duplicate max-age, four PDF/AI header variants, frameable embeds, asset cache policy, and propagates candidate download failures to same-URL live mirror checks. Added isolated Wrangler 4.177.0 Pages local-runtime CI and loopback-only audit mode with production canonical URLs. No deployment or changes to unrelated services. New CI pending; rebuild archive and verify runtime before production approval.
