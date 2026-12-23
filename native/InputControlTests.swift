import Foundation

// Runs the same state machine as the native event monitor, without OS access.
func runInputControlTests() throws -> Int {
    var checks = 0
    func expect(_ value: Bool, _ label: String) throws {
        guard value else { throw failure("Regression: \(label)") }; checks += 1
    }
    func denied(_ body: () throws -> Void) -> Bool { do { try body(); return false } catch { return true } }
    var control = InputControl()
    try expect(denied { _ = try control.propose(1) }, "opening does not authorize input")
    control.start(assist: false, authorization: "session")
    try expect(denied { _ = try control.propose(1) }, "guide mode cannot grant input")
    control.start(assist: true, authorization: nil)
    try expect(try control.propose(1), "per-action is default")
    try expect(!control.approve(999), "stale approval cannot approve a new action")
    try expect(control.approve(1), "matching approval begins execution")
    try expect(!control.approve(1), "double approval cannot execute twice")
    try expect(!control.monitor(.movement, injected: false, panel: false), "cursor drift after approval is harmless")
    try expect(!control.monitor(.deliberate, injected: false, panel: true), "panel confirmation is not intervention")
    try expect(!control.monitor(.deliberate, injected: true, panel: false), "injected events are ignored")
    try control.requireExecuting(1)
    try expect(!control.cancel(999, reason: "late cancel"), "unrelated cancel cannot stop execution")
    try control.requireExecuting(1)
    try expect(control.monitor(.deliberate, injected: false, panel: false), "physical click cancels current action")
    try expect(denied { try control.requireExecuting(1) } && control.enabled, "manual intervention preserves session authorization")
    try expect(denied { _ = try control.propose(2) }, "cancelled execution reserves slot until unwind")
    control.finish(1)
    try expect(try control.propose(2), "next request works without reconnect")
    control.cancel(2, reason: "cancel pending")
    try expect(!control.approve(2) && !control.busy && control.enabled, "cancelled confirmation cannot run later")
    control.start(assist: true, authorization: "session")
    for id in 3...5 {
        try expect(try !control.propose(id), "session authorization skips repeated confirmation")
        try control.requireExecuting(id); control.finish(id)
    }
    _ = try control.propose(6)
    try expect(control.cancel(6, reason: "abort") && control.enabled, "request cancellation preserves session")
    try expect(denied { try control.requireExecuting(6) }, "abort blocks remaining text input")
    control.finish(6)
    _ = try control.propose(7)
    control.stop()
    try expect(!control.enabled && !control.busy && control.authorization == .perAction, "stop revokes all grants")
    try expect(denied { try control.requireExecuting(7) }, "stop blocks old execution")
    try expect(denied { _ = try control.propose(8) }, "no input after stop without local start")
    control.start(assist: true, authorization: "unknown")
    try expect(try control.propose(8), "unknown authorization falls back to confirmation")
    _ = control.approve(8)
    control.finish(7)
    try control.requireExecuting(8)
    try expect(control.executingID == 8, "old task cleanup cannot clear newer execution")
    return checks
}
