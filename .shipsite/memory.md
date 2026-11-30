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
- 2026-11-30 · Maker chose build: The previous run never started (working-copy refused with repository_not_bound even after repo BruceGoo/https-pimg-app was bound — platform state, now to be ret — why: Build check failed on agent_session_not_started:repository_not_bound — the engineer could not even start the working copy despite binding BruceGoo/https-pimg-app, so nothing was built or deployed. That blocker is platform-side, not a produc (from run_f5dedbf1-808)

## Open issues
- 2026-11-30 · 首页渲染曾报四类 blocking：手机端首图把工具首动作压到屏幕中点以下；dropzone/choose/seam-thumb 缺 :active；控件边框 #3a332c 对 #241e19 仅 1.3:1；1px 描边盒子与发丝线 hover 不算回答。修法已写入契约：手机端照片下移/隐藏、:active 填充加深 #1d1814、边框提至 #7a6c5d（3.3:1）、hover 用 2px 边框转琥珀。 — why: 深炭色面板上 #3a332c 一类深边框全部不达 WCAG 1.4.11 的 3:1；暗色主题下控件边框必须 ≥#7a6c5d，hover/pressed 用 2px 边框变色或填充加深，后续内页沿用同一套。 (from run_d606e93b-fdd-design)

## Lessons
- 2026-11-30 · run_f5dedbf1-808 never built: working copy refused with repository_not_bound even after repo BruceGoo/https-pimg-app was created and bound. Platform checkout state, not a site problem — on this error, retry a fresh build — why: Engineer's evidence: run_command refused 3 times before and after binding; the real findings (placeholder pages, checkout chrome, contract mot6b9 fixes) were left untouched because no command could run. (from run_f5dedbf1-808)
