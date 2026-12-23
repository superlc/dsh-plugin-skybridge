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
    return checks
}
