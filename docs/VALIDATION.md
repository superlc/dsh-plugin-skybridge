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
