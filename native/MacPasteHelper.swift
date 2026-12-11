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
func paste(_ target: [String: Any]) throws {
    guard AXIsProcessTrusted() else { throw NSError(domain: "Paste", code: 1, userInfo: [NSLocalizedDescriptionKey: "Enable Accessibility access for LaTeX Math Panel."]) }
    guard let pid = target["pid"] as? Int, pid != Int(owner), let app = NSRunningApplication(processIdentifier: Int32(pid)), !app.isTerminated else {
        throw NSError(domain: "Paste", code: 2, userInfo: [NSLocalizedDescriptionKey: "The previous editor is no longer available."])
    }
    guard app.activate(options: [.activateIgnoringOtherApps]) else { throw NSError(domain: "Paste", code: 3, userInfo: [NSLocalizedDescriptionKey: "Could not activate your editor."]) }
    usleep(200_000)
    guard NSWorkspace.shared.frontmostApplication?.processIdentifier == Int32(pid) else { throw NSError(domain: "Paste", code: 4, userInfo: [NSLocalizedDescriptionKey: "Focus changed before pasting."]) }
    guard let source = CGEventSource(stateID: .combinedSessionState), let down = CGEvent(keyboardEventSource: source, virtualKey: 9, keyDown: true), let up = CGEvent(keyboardEventSource: source, virtualKey: 9, keyDown: false) else {
        throw NSError(domain: "Paste", code: 5, userInfo: [NSLocalizedDescriptionKey: "Could not create paste keystroke."])
    }
    down.flags = .maskCommand; up.flags = .maskCommand
    down.post(tap: .cghidEventTap); up.post(tap: .cghidEventTap)
}
while let line = readLine() {
    var id: Any = NSNull()
    var response: [String: Any]
    do {
        guard let bytes = line.data(using: .utf8), let request = try JSONSerialization.jsonObject(with: bytes) as? [String: Any] else { throw NSError(domain: "Paste", code: 6) }
        id = request["id"] ?? NSNull()
        switch request["action"] as? String {
        case "capture": response = ["id": id, "result": capture()]
        case "paste":
            guard let target = request["target"] as? [String: Any] else { throw NSError(domain: "Paste", code: 7) }
            try paste(target); response = ["id": id, "result": true]
        default: throw NSError(domain: "Paste", code: 8, userInfo: [NSLocalizedDescriptionKey: "Unknown helper action."])
        }
    } catch { response = ["id": id, "error": error.localizedDescription] }
    if let bytes = try? JSONSerialization.data(withJSONObject: response), let output = String(data: bytes, encoding: .utf8) { print(output); fflush(stdout) }
}
