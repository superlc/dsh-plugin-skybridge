# 0.2.4 embedded integration

- Source merges the previously published embedded commit fcb277a with the optimization commit b41bba5. The older popup implementation is no longer the default sky_start path: all controller opens set embedded=true, the client entry and sidebar service are exported, and native UI events travel over the authenticated Harness UI service.
- Harness 0.3.0-rc.3 and 0.3.0-rc.5 each passed 65 tests with zero failures or skips. Tests cover the embedded flag, authenticated owner/session isolation, public sidebar approval policy, optimized fill/text waits, message persistence and locale/icon exports. Old 0.1.5 peers are removed because this embedded host requires 0.3 services.
- The previous embedded UI validation belongs to 0.2.0-dsh03.1. It does not establish live UI/task success for the merged package. Current native/package check results are recorded below; the active DSH collaboration is not interrupted or upgraded automatically.
- Native 0.2.4/build 7 compiled and was ad-hoc signed; 25 control, 24 observation and 7 field self-checks passed. All 20 JavaScript files passed syntax checks. The direct real-helper presentation probe could not run: macOS aborted in _RegisterApplication/NSApplication initialization in this execution environment, before the helper could respond. Hidden-window behavior is covered by the embedded controller path and native presentation guards; a live post-install UI check remains required.
- Final tarball passed the local Next reader with real PluginPackages interception under Node 22: English/Chinese names and descriptions, exact SVG data and both missing-resource recovery checks passed. All packaged files matched release source; embedded client export/activation, 0.2.4/build 7 manifests and the extracted native signature were checked. No active DSH Profile was modified.

# 0.2.3 icon resource fix

- User's Next screenshot shows localized text loaded but `lstat .../icon.svg` failed. 0.2.2 omitted a physical icon and only checked the upstream reader under ordinary Node resolution, which did not expose this desktop resource error. That result did not establish metadata success in the active Next Profile.
- Added distributed `icon.svg`, manifest icon, and both exported icon paths. The metadata suite now checks real exported files and requires a matching SVG data URI from the official reader. Missing-icon diagnostics must preserve localized text; restoring the file must restore full metadata.
- Harness 0.1.5-rc.1, 0.3.0-rc.3 and 0.3.0-rc.5 each passed all 56 tests, zero failures/skips, with peer admission passed.
- Native 0.2.3 helper (build 6) rebuilt and ad-hoc signed; 25 control, 24 observation and 7 editable-field self-checks passed. All 16 JavaScript syntax checks and SVG XML parsing passed.
- The final tarball passed upstream rc.3 metadata checks and the local Next 2.0.29-next reader plus real PluginPackages interception in a temporary Profile, both using Node 22.22.3. Both returned matching English/Chinese text and SVG data, passed missing-locale/missing-icon diagnostics, and recovered after resources were restored. Final tarball resources, native/UI versions and ad-hoc signature were checked.
- The local Next app carries app-boot 0.3.0-rc.3; its compiled reader differs from the npm copy. A read-only extraction of that reader and its loader is isolated under work. An attempted run with Next's signed Node 24.22.3 could not load the isolated third-party native addon because of macOS Team ID library validation; that runtime check did not pass. No protection was disabled. The successful isolated Profile check used Node 22; the user's active Next Profile was not modified, installed or restarted, and live UI/task validation remains pending.

# 0.2.2 metadata resource fix

- Added physical English/Chinese locale JSON resources, npm files admission and an export pattern. Each SDK suite includes a self-reference export-resolution and metadata-value regression.
- Harness 0.1.5-rc.1, 0.3.0-rc.3 and 0.3.0-rc.5: each passed all 55 tests, zero failures and zero skips; declared peer admission passed.
- Native helper rebuilt as 0.2.2 (bundle build 5), ad-hoc signed, and passed 25 control, 24 observation and 7 editable-field checks. All 16 JavaScript files passed syntax checks with Node 20.20.2.
- Official rc.3 `readPluginMeta` with the real Node 22 internal ESM resolver returned both locale titles/descriptions from source. `scripts/verify-metadata.mjs` verifies the final tarball with the same reader, removes locale in a temporary extraction to check the ENOENT/scandir regression, then restores it and checks recovery. The reader and resolver are not mocked.
- No active DSH Profile was changed or restarted. Package metadata validation and SDK/native tests do not establish live desktop task success or end-to-end latency. This is a local package, not an npm release.

# 0.2.1 compatibility fix

- User installation reported DSH 0.3.0-rc.3; 0.2.0 only declared 0.1.5-rc.1 and 0.3.0-rc.5 and was rejected before loading.
- Official 0.3.0-rc.3 SDK packages: 54 tests passed, zero skipped. Tool schemas, public approval policy, attachment output, message identities and durable replay validation passed.
- Added exact 0.3.0-rc.3 peers; SDK verification now checks declared peer admission before execution. Retains exact rc.5 and old baseline support.
- Final matrix: rc.3, rc.5 and 0.1.5-rc.1 each passed peer admission and all 54 tests, zero skipped. A synthetic undeclared rc.4 was rejected before execution.
- 0.2.1 helper compiled and ad-hoc signed; 25 control, 24 observation and 7 editable-field self-checks passed.
- 0.2.0 execution features are preserved. No live DSH Profile was modified or restarted; full desktop task validation remains pending.

# 0.2.0 validation

- Harness 0.1.5-rc.1: 54 tests passed, zero skipped.
- Harness 0.3.0-rc.5 (Next 2.0.30-next dependency baseline): 54 tests passed, zero skipped.
- Native helper: compiled arm64/macOS 14, ad-hoc signature verified; 25 input-control, 24 observation/condition/progress and 7 editable-field policy checks passed.
- All runtime, UI and script JavaScript syntax checks passed.
- Task Lab HTTP fixture: immediate, 2-second delay and failure scenarios returned correct saved state and submission count. This did not exercise desktop input.
- Read-only permission probe of this built helper: screenPermission=false, accessibilityPermission=false. No model-driven live desktop task was run; actual task success rate and end-to-end latency remain unmeasured.
- New installed SDKs are isolated under work; active DSH Profile was not modified. 0.2.0 is a local installation package, not an npm release.

# 0.1.3 session identity fix · 2026-12-23

- Before the fix, the new regression failed in the real DSH validator with `session event at seq 2 lacks an identified message`.
- After using the SDK message constructor for both paths, all 45 Node/SDK tests passed with no skips.
- The regression serializes inbox and user/message events to JSON and restores them twice using `Session.create`; ids are distinct for repeated instructions and preserved across event copies and restores. The legacy shape is explicitly rejected.
- This verifies the persistence contract on Harness 0.1.5-rc.1. A live desktop restart/resume and model-driven desktop task remain to be verified by the user.

# Validation record · 0.1.2 · 2026-12-18

## Verified for this revision

| Check | Result |
|---|---|
| Compatibility baseline | DSH Desktop 2.0.9; bundled Harness 0.1.5-rc.1 |
| JavaScript / actual SDK tests | 43 passed, 0 failed, 0 skipped (35 Node + 8 SDK) |
| Native regression checks | 25 input-control + 14 observation checks, plus coordinates; no OS capture or input injection |
| Native compilation | Swift 5 language mode, arm64, macOS 14 deployment target |
| JavaScript syntax | Host, observation routing, controller, bridge and UI passed node --check |

The real SDK tests exercise the default observe/action chain with a stubbed native bridge and verify image attachment rendering from action results. No real model or OS event is involved. The real SDK was read from the installed application and is not redistributed.

New Node checks cover automatic vision, OCR fallback without local grant or model support, explicit hybrid/OCR, legacy includeImage, conflict rejection, action follow-up without an extra observe request, opt-out, bounded wait, native capture/attachment failure after input, and stop/reconnect/abort during asynchronous work. Post-input attachment failures preserve executed=true and remove the unusable observation.

Native checks run the same InputControl, ObservationOptions and ActionObservation logic as production. They verify vision excludes OCR, OCR excludes image export, local screenshot consent cannot be bypassed, follow-up success preserves the new frame, and failure or invalidation drops it. Existing 25 authorization/cancellation checks remain passing. These state checks do not exercise ScreenCaptureKit, Vision recognition, real mouse/key injection or focus behavior.

## Evidence limits

This revision has not been installed into the active DSH Profile automatically. There is no measured end-to-end speed comparison with 0.1.1, no actual Flash API call, and no live model desktop task completion. Reduced OCR work and fewer model-visible tool calls are implementation changes, not measured claims of a specific speedup.

UI changes in this revision are version text and observation metadata text; live WKWebView rendering has not been revalidated. The previous 0.1.1 authorization preview results do not establish native performance.

Also unverified: multi-display/Retina coordinates, scene checks on animated pages, Chinese offline dictation, Intel Macs and newer Harness APIs. The coarse scene-change threshold is unchanged and may reject animations. The post-action wait is bounded, not a page-load detector.

## Acceptance after upgrade

1. Stop the old companion, install 0.1.2 from the DSH-provided terminal, restart through DSH Settings, and check the panel version.
2. With 4.1-Flash selected, start Assist with local image sharing and session input consent. Default sky_observe should return observationMode=vision, ocrPerformed=false, ocrMs=0 and an image attachment. If auto falls back, inspect routing and the DSH model metadata; do not falsify image support.
3. On a harmless test page, execute a click. Confirm executed=true, a new observation.frameId and an image. Use that frame directly for the next action without sky_observe. Input still requires current scene/focus and authorization.
4. Compare vision, ocr and hybrid on the same stable page with repeated observations. Record capture/OCR/encode/tool totals separately. Compare complete task time and tool-call count with 0.1.1 using the same model, thinking settings and network conditions. Do not count authorization waiting as OCR/model latency.
5. Test observeAfter=false; no follow-up is returned and the next action needs a fresh observe. Test settleMs for a slow transition and inspect loading explicitly.
6. Trigger an observation failure after a harmless action (for example focus change). Confirm executed=true plus observationError, no repeat input, and ability to observe again without reconnect.
7. Retest continuous authorization, per-action approval/rejection, normal mouse movement, deliberate user interruption, double Esc, pending-call cancellation and the 10-minute expiry. Interruption must await a new user instruction; stopping revokes all grants.
8. With image sharing off or a text-only model, auto must use OCR and create no screenshot attachment. Explicit vision without local consent must reject before executing input.

# 0.2.0-dsh03.1 内嵌版验证

使用当前 DSH NEXT 随包真实 SDK。45 项原回归 + 7 项面板隔离、停止清理、取消订阅、Remote 注册、用户权限与审批策略检查通过。
原生程序重新编译并本地签名；25 项控制状态、14 项观察状态及坐标检查通过。
前端使用宿主 sidebar.right.pane.tab 与会话顶部入口，CSS 读取宿主主题 token。

安装后的可视验证另记；自动测试不代表已执行真实录屏、键鼠或手机端完整任务。

实际 DSH UI 已验证：顶部入口、右侧栏、连接、屏幕/权限列表、协助模式选项、权限刷新、停止清理、明暗主题。已恢复跟随系统主题。未启动录屏或键鼠授权，未进行手机端端到端测试。
