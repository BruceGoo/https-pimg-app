# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
_(none yet)_

## Product decisions
- 2026-12-11 · Site deploys under the gongapps.cn subdirectory /image-combiner/ (owner request): NEXT_PUBLIC_SITE_URL carries the path, lib/base-path.ts prefixes plain <a>/fetch/manifest paths, worker.mjs strips the prefix before /api  — why: Owner: "你直接部署在gongapps.cn 的一个二级目录下面" — apex/www serve their existing hub; measured refund/cancel line beside the offer and the real 7-day results count (/api/_site/stats from result events) are owner asks too and must survive later edits. (from run_8ea1a8c6-fc4)
- 2026-11-30 · Maker chose build_backend: Replace the platform's static starter worker.mjs at the repository ROOT with the site's own Worker so the tree is publishable under backend_mode WORKER_REQUIRED — why: The build check failed at publish for the second time with the identical cause: backend_mode is WORKER_REQUIRED (Google sign-in + /api/pay/ + contact route per the approved backend-contract.md, implementation_status READY, blockers []) but (from run_f5a5ab18-dd6)
- 2026-11-30 · Maker chose build_backend: Replace the static starter worker.mjs with the site's own Worker that serves the built pages AND every /api route the approved backend contract declares: /api/a — why: The last build check failed at publish: the plan declares backend_mode WORKER_REQUIRED (Google sign-in, /api/pay/ payment path, contact + events routes per backend-contract.md), but the repository still carries the platform's static starter (from run_c11023fe-6f5)
- 2026-11-30 · Maker chose build: The previous run never started (working-copy refused with repository_not_bound even after repo BruceGoo/https-pimg-app was bound — platform state, now to be ret — why: Build check failed on agent_session_not_started:repository_not_bound — the engineer could not even start the working copy despite binding BruceGoo/https-pimg-app, so nothing was built or deployed. That blocker is platform-side, not a produc (from run_f5dedbf1-808)

## Open issues
- 2026-12-11 · QA keeps finding: route-2:jtbd-e2e-failed:text-transform:contact-form:capability_action_failed: observed error state — why: it blocked 8 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 8×] (from run_ac61e444-e27-infra-qa)
- 2026-11-30 · Worker routes all 8 contract /api paths, but no D1 database exists yet in the owner's Cloudflare account and none is bound in wrangler.toml, so /api/_site/contact, /api/_site/events and /api/pay/subscription answer 503 d — why: This machine (owner's WSL) has no CLOUDFLARE_API_TOKEN (wrangler whoami: not authenticated), so the D1 database could not be created and no binding could be recorded; creating one needs the owner's Cloudflare credentials, then migrations under backend/migratio (from run_ed934f06-152)
- 2026-11-30 · 首页渲染曾报四类 blocking：手机端首图把工具首动作压到屏幕中点以下；dropzone/choose/seam-thumb 缺 :active；控件边框 #3a332c 对 #241e19 仅 1.3:1；1px 描边盒子与发丝线 hover 不算回答。修法已写入契约：手机端照片下移/隐藏、:active 填充加深 #1d1814、边框提至 #7a6c5d（3.3:1）、hover 用 2px 边框转琥珀。 — why: 深炭色面板上 #3a332c 一类深边框全部不达 WCAG 1.4.11 的 3:1；暗色主题下控件边框必须 ≥#7a6c5d，hover/pressed 用 2px 边框变色或填充加深，后续内页沿用同一套。 (from run_d606e93b-fdd-design)

## Lessons
- 2026-12-11 · The "24px indent (176 vs 152)" alignment finding on this site is a false positive: 176px is button-label text inside a button's own 24px padding; every named element's border box sits on the shared 152px content edge. Do — why: Measured on the built dist at 1440px (playwright, run_… repair round): A.button-primary x=152 with pl=24px on /about/ and /image-combiner-to-pdf/; true of every button site-wide, so it is not a layout misalignment. (from run_ac61e444-e27)
- 2026-12-11 · Funnel verification traps: Playwright's r.postData() returns null for navigator.sendBeacon requests (events look "MISSING" though they fire — confirm with curl against wrangler dev instead), and page.setInputFiles REPLAC — why: Both made a passing implementation look broken in a Playwright pass and cost investigation time; curl to /api/_site/events and reading addFiles proved the events and limit card work. (from run_8ea1a8c6-fc4)
- 2026-11-30 · Root backend-manifest.json must carry BOTH "backendMode": "WORKER_REQUIRED" (the deploy floor reads it) and "contract": "shipsite.backend-manifest.v1" + routes/authEnabled (the backend behavior smoke reads it); also db/s — why: Two rounds of backend_smoke_checker_crashed (ENOENT backend-manifest.json) came from the old-format manifest living at backend/backend-manifest.json; the first rewritten manifest then dropped backendMode and failed the deploy floor a third time. (from run_32a0a93a-8ff)
- 2026-11-30 · On this WORKER_REQUIRED site a backend run is not done until worker.mjs at the repo ROOT routes all 8 contract /api paths and the engineer has booted it locally and probed each route for a non-404 answer; the worker come — why: Two consecutive build checks (ver_c11023fe-6f5, ver_f5a5ab18-dd6) failed publish on the identical gap: the static starter worker.mjs was never replaced, so the second backend run was sent with a probe-before-finish requirement. (from run_f5a5ab18-dd6)
- 2026-11-30 · The starter worker.mjs only serves static pages; this site's plan is WORKER_REQUIRED, so publish fails with owner_repository_publish_refused:site_tree_unpublishable until worker.mjs implements every /api route in backend — why: Build check for ver_c11023fe-6f5 refused publish on exactly this gap; pages were already built, only the backend was never written. (from run_c11023fe-6f5)
- 2026-11-30 · run_f5dedbf1-808 never built: working copy refused with repository_not_bound even after repo BruceGoo/https-pimg-app was created and bound. Platform checkout state, not a site problem — on this error, retry a fresh build — why: Engineer's evidence: run_command refused 3 times before and after binding; the real findings (placeholder pages, checkout chrome, contract mot6b9 fixes) were left untouched because no command could run. (from run_f5dedbf1-808)
