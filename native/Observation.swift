import Foundation

func monotonicTime() -> TimeInterval { ProcessInfo.processInfo.systemUptime }
func elapsedMs(_ start: TimeInterval) -> Double { ((monotonicTime() - start) * 10_000).rounded() / 10 }

struct ObservationOptions {
    let mode: String
    var includesImage: Bool { mode != "ocr" }
    var usesOCR: Bool { mode != "vision" }
    init(_ params: [String: Any], shareImages: Bool) throws {
        let requested = params["observationMode"] as? String ?? (params["includeImage"] as? Bool == true ? "vision" : "ocr")
        guard ["vision", "ocr", "hybrid"].contains(requested) else { throw failure("无效的观察模式") }
        guard requested == "ocr" || shareImages else { throw failure("请用户先在面板明确开启「允许模型接收截图」") }
        mode = requested
    }
}

// A narrow, observable postcondition; never a claim that a whole task succeeded.
struct TextCondition {
    let expected: String?
    let timeoutMs: Int
    init(_ params: [String: Any]) throws {
        if let raw = params["expectText"] {
            guard let text = raw as? String, !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty, text.utf16.count <= 200 else { throw failure("expectText 需要 1–200 字符") }
            expected = text
        } else { expected = nil }
        if let raw = params["waitTimeoutMs"] {
            guard expected != nil, let ms = raw as? Int, ms >= 0, ms <= 5000 else { throw failure("waitTimeoutMs 需要 expectText，范围 0–5000") }; timeoutMs = ms
        } else { timeoutMs = expected == nil ? 0 : 1500 }
    }
    static func normalized(_ value: String) -> String {
        value.folding(options: [.caseInsensitive, .widthInsensitive], locale: Locale(identifier: "en_US_POSIX")).components(separatedBy: .whitespacesAndNewlines).joined()
    }
    func matches(_ lines: [[String: Any]]) -> Bool {
        guard let expected else { return false }
        let text = lines.filter { ($0["confidence"] as? Double ?? 0) >= 0.65 }.compactMap { $0["text"] as? String }.joined(separator: " ")
        return Self.normalized(text).contains(Self.normalized(expected))
    }
}

struct InputProgress {
    private(set) var inputSent = false
    private(set) var charactersSent = 0
    mutating func posted() { inputSent = true }
    mutating func typed() { inputSent = true; charactersSent += 1 }
    func interrupted(_ reason: String, waitForUser: Bool) -> [String: Any] {
        ["executed": false, "inputSent": inputSent, "partial": inputSent, "charactersSent": charactersSent, "actionError": reason,
         "nextStep": waitForUser ? "wait_for_user" : "observe",
         "verification": "操作未完整完成；可能已产生输入。不要自动重放，先检查实际状态；用户中断后等待新指令。"]
    }
}

// Track the new frame independently of the consumed pre-action frame. A failed
// follow-up is still a successful input, and must never invite an automatic retry.
struct ActionObservation {
    private(set) var frameID: String?
    private(set) var result: [String: Any] = [:]
    mutating func completed(_ observation: [String: Any]) {
        frameID = observation["frameId"] as? String
        result = ["observation": observation, "verification": "Input injected. Inspect observation to verify the app result; use observation.frameId for the next input. Loading may still be in progress."]
    }
    mutating func failed(_ reason: String) {
        frameID = nil
        result = ["observationError": reason, "verification": "输入已执行，但后续观察失败。不要重复操作。若用户中断，等待用户的新指令；否则调用 sky_observe 查看实际结果。"]
    }
    func preserveFrame(currentID: String?, valid: Bool) -> Bool { valid && frameID != nil && currentID == frameID }
    mutating func resultForRecovery(waitForUser: Bool) { result["nextStep"] = waitForUser ? "wait_for_user" : "observe" }
}

func runObservationTests() throws -> Int {
    var checks = 0
    func expect(_ condition: Bool, _ label: String) throws {
        guard condition else { throw failure("Regression: \(label)") }; checks += 1
    }
    func denied(_ body: () throws -> Void) -> Bool { do { try body(); return false } catch { return true } }
    let vision = try ObservationOptions(["observationMode": "vision"], shareImages: true)
    try expect(!vision.usesOCR && vision.includesImage, "vision skips OCR")
    let ocr = try ObservationOptions(["observationMode": "ocr"], shareImages: false)
    try expect(ocr.usesOCR && !ocr.includesImage, "OCR never exports pixels")
    let hybrid = try ObservationOptions(["observationMode": "hybrid"], shareImages: true)
    try expect(hybrid.usesOCR && hybrid.includesImage, "hybrid explicitly enables both")
    for mode in ["vision", "hybrid"] {
        try expect(denied { _ = try ObservationOptions(["observationMode": mode], shareImages: false) }, "native image consent is mandatory")
    }
    try expect(denied { _ = try ObservationOptions(["observationMode": "auto"], shareImages: true) }, "host must resolve model capabilities")
    try expect(try ObservationOptions([:], shareImages: true).mode == "ocr", "old native callers default to OCR")
    try expect(try !ObservationOptions(["includeImage": true], shareImages: true).usesOCR, "legacy images use fast vision")
    var followup = ActionObservation()
    try expect(!followup.preserveFrame(currentID: "old", valid: true), "input consumes old frame")
    followup.completed(["frameId": "new"])
    try expect(followup.preserveFrame(currentID: "new", valid: true), "successful follow-up survives cleanup")
    try expect(!followup.preserveFrame(currentID: "old", valid: true), "old frame cannot survive cleanup")
    try expect(!followup.preserveFrame(currentID: "new", valid: false), "stop/cancel invalidates new frame")
    followup.failed("capture failed")
    try expect(followup.result["observationError"] != nil && followup.result["observation"] == nil, "follow-up failure explicitly reports executed input without a frame")
    try expect(!followup.preserveFrame(currentID: "new", valid: true), "failed follow-up cannot keep a frame")
    let condition = try TextCondition(["expectText": "保存成功", "waitTimeoutMs": 2000])
    try expect(condition.matches([["text": "保存 成功", "confidence": 0.9]]), "OCR condition tolerates whitespace")
    try expect(!condition.matches([["text": "保存成功", "confidence": 0.3]]), "low confidence does not verify")
    try expect(!condition.matches([["text": "保存失败", "confidence": 0.9]]), "wrong outcome stays unmatched")
    try expect(try TextCondition(["expectText": "Ready"]).matches([["text": "ＲＥＡＤＹ", "confidence": 0.9]]), "width and case normalization")
    for params: [String: Any] in [["waitTimeoutMs": 100], ["expectText": ""], ["expectText": "x", "waitTimeoutMs": 5001]] {
        try expect(denied { _ = try TextCondition(params) }, "invalid wait is rejected")
    }
    var progress = InputProgress()
    try expect(progress.interrupted("focus", waitForUser: false)["partial"] as? Bool == false, "before-input failure is not partial")
    progress.posted(); progress.typed()
    let interrupted = progress.interrupted("human", waitForUser: true)
    try expect(interrupted["inputSent"] as? Bool == true && interrupted["executed"] as? Bool == false, "partial input differs from completed input")
    try expect(interrupted["charactersSent"] as? Int == 1 && interrupted["nextStep"] as? String == "wait_for_user", "interruption never invites replay")
    return checks
}
