import AppKit
if CommandLine.arguments.contains("--check-permissions") {
    output(["screenPermission": CGPreflightScreenCaptureAccess(), "accessibilityPermission": AXIsProcessTrusted(), "requestsPermissions": false]); exit(0)
}

if CommandLine.arguments.contains("--self-test") {
    do { _ = try coordinate(0.5); do { _ = try coordinate(1.5); fatalError("coordinate accepted") } catch {}
        let checks = try runInputControlTests()
        let observationChecks = try runObservationTests()
        let fieldChecks = try runEditableFieldTests()
        output(["ok": true, "controlChecks": checks, "observationChecks": observationChecks, "fieldChecks": fieldChecks, "protocol": 1, "platform": "macOS 14+", "capture": "ScreenCaptureKit", "ocr": "Vision", "speech": "on-device only"]); exit(0)
    } catch { output(["ok": false, "error": error.localizedDescription]); exit(1) }
}
MainActor.assumeIsolated {
    let app = NSApplication.shared
    let delegate = Companion(); app.delegate = delegate
    withExtendedLifetime(delegate) { app.run() }
}
