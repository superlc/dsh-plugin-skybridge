import AppKit

// Only a single, writable, non-secure AX text control may receive compound fill.
func validateEditableField(role: String, subrole: String, writable: Bool, sameApp: Bool, containsPoint: Bool) throws {
    guard ["AXTextField", "AXTextArea"].contains(role), subrole != "AXSecureTextField", writable, sameApp, containsPoint else {
        throw failure("fill 目标必须是同一应用中可写的非密码输入框；请重新观察，不要改用盲目输入")
    }
}

func axAttribute(_ element: AXUIElement, _ attribute: String) throws -> CFTypeRef {
    var value: CFTypeRef?
    guard AXUIElementCopyAttributeValue(element, attribute as CFString, &value) == .success, let value else { throw failure("无法读取输入框属性") }
    return value
}

func editableField(at point: CGPoint, app: NSRunningApplication) throws -> AXUIElement {
    guard !["com.apple.Terminal", "com.googlecode.iterm2", "dev.warp.Warp-Stable"].contains(app.bundleIdentifier ?? "") else { throw failure("fill 不支持终端窗口") }
    var hit: AXUIElement?
    guard AXUIElementCopyElementAtPosition(AXUIElementCreateApplication(app.processIdentifier), Float(point.x), Float(point.y), &hit) == .success, var element = hit else { throw failure("无法定位可访问的输入框") }
    for _ in 0..<5 {
        let role = (try? axAttribute(element, kAXRoleAttribute)) as? String ?? ""
        let subrole = (try? axAttribute(element, kAXSubroleAttribute)) as? String ?? ""
        guard subrole != "AXSecureTextField" else { throw failure("fill 不支持密码输入框") }
        if ["AXTextField", "AXTextArea"].contains(role) {
            var writable = DarwinBoolean(false); var pid: pid_t = 0
            let canSet = AXUIElementIsAttributeSettable(element, kAXValueAttribute as CFString, &writable) == .success && writable.boolValue
            AXUIElementGetPid(element, &pid)
            let position = try axAttribute(element, kAXPositionAttribute)
            let size = try axAttribute(element, kAXSizeAttribute)
            guard CFGetTypeID(position) == AXValueGetTypeID(), CFGetTypeID(size) == AXValueGetTypeID() else { throw failure("无法读取输入框位置") }
            var origin = CGPoint.zero; var dimensions = CGSize.zero
            guard AXValueGetValue(position as! AXValue, .cgPoint, &origin), AXValueGetValue(size as! AXValue, .cgSize, &dimensions) else { throw failure("输入框位置无效") }
            try validateEditableField(role: role, subrole: subrole, writable: canSet, sameApp: pid == app.processIdentifier, containsPoint: CGRect(origin: origin, size: dimensions).contains(point))
            _ = try axAttribute(element, kAXValueAttribute)
            return element
        }
        let parent = try axAttribute(element, kAXParentAttribute)
        guard CFGetTypeID(parent) == AXUIElementGetTypeID() else { break }
        element = parent as! AXUIElement
    }
    throw failure("目标不是可访问输入框，fill 已拒绝")
}

func requireFieldFocus(_ field: AXUIElement, app: NSRunningApplication) throws {
    guard NSWorkspace.shared.frontmostApplication?.processIdentifier == app.processIdentifier else { throw failure("fill 前台应用已改变") }
    let focused = try axAttribute(AXUIElementCreateApplication(app.processIdentifier), kAXFocusedUIElementAttribute)
    guard CFEqual(focused, field) else { throw failure("fill 输入焦点已改变，可能已输入部分文字") }
}

func runEditableFieldTests() throws -> Int {
    try validateEditableField(role: "AXTextField", subrole: "", writable: true, sameApp: true, containsPoint: true)
    try validateEditableField(role: "AXTextArea", subrole: "", writable: true, sameApp: true, containsPoint: true)
    for test in [("AXButton", "", true, true, true), ("AXTextField", "AXSecureTextField", true, true, true), ("AXTextField", "", false, true, true), ("AXTextField", "", true, false, true), ("AXTextField", "", true, true, false)] {
        do { try validateEditableField(role: test.0, subrole: test.1, writable: test.2, sameApp: test.3, containsPoint: test.4) } catch { continue }
        throw failure("Regression: unsafe fill target accepted")
    }
    return 7
}
