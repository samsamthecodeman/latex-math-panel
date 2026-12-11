import AppKit
import ApplicationServices
import Foundation

let owner = Int32(CommandLine.arguments[1]) ?? 0
func capture() -> Any {
    guard let app = NSWorkspace.shared.frontmostApplication else { return NSNull() }
    let bundle = (app.bundleIdentifier ?? "").lowercased()
    if app.processIdentifier == owner || app.processIdentifier == ProcessInfo.processInfo.processIdentifier || bundle.contains("logi") { return NSNull() }
    return ["pid": Int(app.processIdentifier)]
}
func focusTarget(_ target: [String: Any]) throws -> Int32 {
    guard AXIsProcessTrusted() else { throw NSError(domain: "Paste", code: 1, userInfo: [NSLocalizedDescriptionKey: "Enable Accessibility access for LaTeX Math Panel."]) }
    guard let pid = target["pid"] as? Int, pid != Int(owner), let app = NSRunningApplication(processIdentifier: Int32(pid)), !app.isTerminated else {
        throw NSError(domain: "Paste", code: 2, userInfo: [NSLocalizedDescriptionKey: "The previous editor is no longer available."])
    }
    guard app.activate(options: [.activateIgnoringOtherApps]) else { throw NSError(domain: "Paste", code: 3, userInfo: [NSLocalizedDescriptionKey: "Could not activate your editor."]) }
    usleep(200_000)
    guard NSWorkspace.shared.frontmostApplication?.processIdentifier == Int32(pid) else { throw NSError(domain: "Paste", code: 4, userInfo: [NSLocalizedDescriptionKey: "Focus changed before pasting."]) }
    return Int32(pid)
}
func sendCommand(_ key: CGKeyCode) throws {
    guard let source = CGEventSource(stateID: .combinedSessionState), let down = CGEvent(keyboardEventSource: source, virtualKey: key, keyDown: true), let up = CGEvent(keyboardEventSource: source, virtualKey: key, keyDown: false) else {
        throw NSError(domain: "Paste", code: 5, userInfo: [NSLocalizedDescriptionKey: "Could not create paste keystroke."])
    }
    down.flags = .maskCommand; up.flags = .maskCommand
    down.post(tap: .cghidEventTap); up.post(tap: .cghidEventTap)
}
func selection(_ target: [String: Any]) throws -> String {
    let pid = try focusTarget(target)
    let board = NSPasteboard.general
    let count = board.changeCount
    try sendCommand(8)
    for _ in 0..<20 {
        usleep(40_000)
        guard NSWorkspace.shared.frontmostApplication?.processIdentifier == pid else { throw NSError(domain: "Paste", code: 9, userInfo: [NSLocalizedDescriptionKey: "Focus changed while capturing highlighted text."]) }
        if board.changeCount != count {
            let text = board.string(forType: .string) ?? ""
            if text.count > 20000 { throw NSError(domain: "Paste", code: 10, userInfo: [NSLocalizedDescriptionKey: "Highlight a shorter expression (under 20,000 characters)."]) }
            return text
        }
    }
    return ""
}
func paste(_ target: [String: Any]) throws { _ = try focusTarget(target); try sendCommand(9) }
while let line = readLine() {
    var id: Any = NSNull()
    var response: [String: Any]
    do {
        guard let bytes = line.data(using: .utf8), let request = try JSONSerialization.jsonObject(with: bytes) as? [String: Any] else { throw NSError(domain: "Paste", code: 6) }
        id = request["id"] ?? NSNull()
        switch request["action"] as? String {
        case "capture": response = ["id": id, "result": capture()]
        case "selection":
            guard let target = request["target"] as? [String: Any] else { throw NSError(domain: "Paste", code: 7) }
            response = ["id": id, "result": try selection(target)]
        case "paste":
            guard let target = request["target"] as? [String: Any] else { throw NSError(domain: "Paste", code: 7) }
            try paste(target); response = ["id": id, "result": true]
        default: throw NSError(domain: "Paste", code: 8, userInfo: [NSLocalizedDescriptionKey: "Unknown helper action."])
        }
    } catch { response = ["id": id, "error": error.localizedDescription] }
    if let bytes = try? JSONSerialization.data(withJSONObject: response), let output = String(data: bytes, encoding: .utf8) { print(output); fflush(stdout) }
}
