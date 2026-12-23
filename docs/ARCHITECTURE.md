# Embedded panel (0.2.0-dsh03.1)

The DSH Client registers a session header entry and sidebar.right.pane.tab. It uses host theme tokens and React from the host module table. No iframe or additional HTTP server is created.

Client actions and long-lived state reads use the existing authenticated Connection/Gateway. SkybridgeUI only accepts owner Peers with interactions=answer. Start and approve are user-only RPCs, never exposed as model tools. Both start-assist and approve recheck Harness approval policy. Native state validates modes, displays, permission state and matching pending request IDs.

PanelState publishes ephemeral state only to the owning conversation; stop clears screenshots, draft and approvals. The client drops older revisions and retired helper generations. Native helper communication remains private stdin/stdout. Embedded mode emits UI messages on this pipe and leaves its standalone window hidden; guide annotations still use a separate transparent overlay. Explicit approval can return focus from the DSH parent application to the previously observed target.

The remaining document describes the original native capture/input engine.

# Architecture

```text
Harness conversation / selected model
          │ six typed tools; user steer; disposal
          ▼
Cordis Host plugin (src/index.js)
          │ SDK schemas, ObservationTools routing + attachment/timing handling, approval-policy check
          ▼
SkyController ── one owner, serial request, cancellation epoch
          │
NativeBridge ── bounded JSON lines over private stdin/stdout
          │
Skybridge.app (Swift / macOS 14+)
   ├── WKWebView: local-only control/confirmation surface
   ├── ScreenCaptureKit: selected display, helper windows excluded
   ├── Vision: optional local OCR + normalized boxes; skipped in vision mode
   ├── CGEvent: one locally authorized input + paired key/button events
   ├── NSWindow: non-interactive guide overlay
   └── Speech / AVAudioEngine: on-device transcript draft
```

The companion is a separate app because this DSH Desktop release runs the Host in an Electron utility process. It cannot assume main-process Electron APIs are available.

## Protocol and lifecycle

Requests: `{ id, method, params }`. Responses: `{ id, result }` or `{ id, error }`. Events: `stopped`, `instruction`. Native stdout is protocol-only; stderr is drained without sending OS diagnostics into model context. No network control server exists.

Native UI owns consent: opening the panel does not capture; start fixes the selected display, guide/assist mode, per-action/session authorization and image-sharing choice until stopped (maximum 10 minutes). Native start is the only path granting input consent; model tool arguments cannot change authorization. Stop removes its connected state. Only a later `sky_start` reconnects a Harness agent; a stale panel cannot quietly resume capture.

Frames bind UUID + wall-clock age + display layout + original foreground app. Input revalidates them after confirmation and a one-second focus-settling window in per-action mode, or a 250 ms focus-settling window in session mode, then compares a coarse screenshot signature. Every execution attempt consumes the pre-action frame, including failed/interrupted attempts. A successful follow-up capture publishes a new frame, preserved through execution cleanup and usable by the next action. The coarse detector can reject animated pages and is not a guarantee that no small scene changes occurred.

`InputControl` in Swift owns pending/executing request IDs and local consent. Execution is reserved before the first async suspension. `cancel` withdraws queued approval, marks the request invalid during capture, and interrupts only the matching active input. A cancelled execution retains its slot until unwind; a late completion cannot clear a newer request. Confirmation/rejection from the UI also carries the original request ID. Ordinary mouse movement, the panel confirmation click and injected events are ignored. A deliberate physical input outside the panel interrupts only that action, returns an error and preserves session/transport ownership. Only explicit stop, expiry, close, EOF or process failure emits `stopped`. Epoch checks drop old OCR and late bridge results. Parent EOF quits the companion. No action batching or unrestricted shell command is implemented.

## Compatibility contract verified from installed distribution

- Named Cordis exports: `name`, `inject`, `apply`.
- Bundle: `package.json.dsh.bundle.patch` with an `insert` patch row.
- `ctx.tools.register(defineTool(...))`, author DSL parameters, output `type: json`, and `isConcurrencySafe`.
- Optional parameters OMIT `required`; this SDK rejects `required: false`.
- Images render as `{ type: 'image', attachment }`, never guessed `image_url` objects.
- `ctx.get('llm').resolveModelInfo(provider, model, signal).inputModalities` gates vision.
- `ctx.get('attachments').saveImage({data,mediaType,name})` owns image persistence.
- `exec.agent.steer({ content, source: {kind:'user'} })` submits an explicitly sent panel instruction.
- `ctx.get('approval').effectivePolicy(session)` must be `ask` before input. In this SDK, `never` explicitly rejects requests; it is not a full-access policy. The plugin does not install a global auto-approval handler.

## Extensions for a later release

Real-time video/audio would need a provider that explicitly supports that transport, frame backpressure, a cost budget, and interruption semantics across model generation and native input. It cannot be achieved by labeling repeated screenshots “streaming”.

Cross-platform support needs native Windows/Linux capture, permissions, keyboard mapping, physical-input detection and overlays, behind the same protocol. A current Harness release needs its own contract tests and actual Desktop installation test before widening the peer range.

## Known limits

No secure-field detection, drag-and-drop, AX element tree, app allowlist, speech synthesis or semantic risk classifier. The user chooses per-action confirmation or a native-owned session grant; continuous mode does not classify action consequences. Each guide overlay assumes the selected display's current geometry. Multimonitor/DPI conversion, accessibility events, audio devices and non-Chinese input methods need permissioned hardware verification.

## Observation and performance contract (0.1.2)

- Public observationMode: auto / vision / ocr / hybrid. Auto checks the current native shareImages grant and the actual model inputModalities. No new consent is inferred from model capability. Explicit image modes are validated in the Host and again in the native helper before capture/input.
- Native ObservationOptions receives only resolved modes. Vision never constructs a VNRecognizeTextRequest; OCR remains accurate Chinese/English. Screenshot geometry, scene checks and bounds are unchanged. Capture timestamps are recorded before OCR so processing cannot extend the 30-second frame lifetime.
- sky_action defaults to observeAfter=true. The same native request retains its executing slot during a bounded settle wait (default 250 ms, configurable 0–2000) and capture. Only that executing request may perform this internal observation; external observe/action requests remain excluded.
- ActionObservation tracks the new frame separately from the consumed input frame. Stop, epoch change or cancellation discards it. Late cleanup must not clear another generation's frame. Input completion is not proof of application success or completed page loading.
- Follow-up capture or attachment failure returns executed=true plus observationError, without a usable new frame. This must trigger observation, never a blind input retry. Interruption still requires a fresh user instruction. Stop/abort during attachment saving discards the late response; attachments already persisted remain under Harness retention.
- The action result stores fresh metadata in observation and renders the image as a top-level Harness image attachment block. JPEG base64 never enters the text tool result. Capability resolution and attachment persistence are guarded by owner and epoch checks.
- Native timings use monotonic system uptime; Host uses performance.now(). Totals contain their sub-stages. Model generation/queue/network latency is outside this plugin's measurements. No telemetry or image disk logging is introduced beyond authorized Harness attachments.
