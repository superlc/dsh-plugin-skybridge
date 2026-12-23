import AppKit

if CommandLine.arguments.contains("--self-test") {
    do { _ = try coordinate(0.5); do { _ = try coordinate(1.5); fatalError("coordinate accepted") } catch {}
        let checks = try runInputControlTests()
        let observationChecks = try runObservationTests()
        output(["ok": true, "controlChecks": checks, "observationChecks": observationChecks, "protocol": 1, "platform": "macOS 14+", "capture": "ScreenCaptureKit", "ocr": "Vision", "speech": "on-device only"]); exit(0)
    } catch { output(["ok": false, "error": error.localizedDescription]); exit(1) }
}
MainActor.assumeIsolated {
    let app = NSApplication.shared
    let delegate = Companion(); app.delegate = delegate
    withExtendedLifetime(delegate) { app.run() }
}
