import Foundation

enum InputAuthorization: String { case perAction = "per-action", session = "session" }
enum PhysicalInput { case movement, deliberate }

// Native UI alone grants session consent. Transport requests cannot change it.
// Keep a cancelled execution reserved until its async task has unwound.
struct InputControl {
    private(set) var enabled = false
    private(set) var authorization = InputAuthorization.perAction
    private(set) var pendingID: Int?
    private(set) var executingID: Int?
    private(set) var interruption: String?
    var busy: Bool { pendingID != nil || executingID != nil }

    mutating func start(assist: Bool, authorization requested: String?) {
        stop()
        enabled = assist
        authorization = assist && requested == InputAuthorization.session.rawValue ? .session : .perAction
    }
    mutating func propose(_ id: Int) throws -> Bool {
        guard enabled else { throw failure("需要在本地面板开启协助模式") }
        guard !busy else { throw failure("已有待处理操作") }
        interruption = nil
        if authorization == .session { executingID = id; return false }
        pendingID = id; return true
    }
    mutating func approve(_ id: Int) -> Bool {
        guard enabled, pendingID == id, executingID == nil else { return false }
        pendingID = nil; executingID = id; interruption = nil; return true
    }
    @discardableResult mutating func cancel(_ id: Int, reason: String) -> Bool {
        if pendingID == id { pendingID = nil; return true }
        if executingID == id { interruption = reason; return true }
        return false
    }
    @discardableResult mutating func monitor(_ input: PhysicalInput, injected: Bool, panel: Bool) -> Bool {
        guard !injected, !panel, input == .deliberate, let id = executingID else { return false }
        return cancel(id, reason: "检测到用户点击、拖动、滚动或按键，本次操作已取消，连接仍保留。可能已输入部分内容；等待用户的新指令后重新观察，不要自动重试。")
    }
    func requireExecuting(_ id: Int) throws {
        guard enabled, executingID == id else { throw failure("操作授权已失效") }
        if let interruption { throw failure(interruption) }
    }
    mutating func finish(_ id: Int) {
        if pendingID == id { pendingID = nil }
        if executingID == id { executingID = nil; interruption = nil }
    }
    mutating func stop() {
        enabled = false; authorization = .perAction; pendingID = nil; executingID = nil; interruption = nil
    }
}
