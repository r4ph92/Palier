import Foundation
import UIKit

// #14 spike: status lines written to a file as they happen, so a region event survives the app being suspended,
// terminated, then relaunched by iOS, when the JavaScript log of the session is gone. One JSON object per line.
enum DiagnosticJournal {
  private static var fileURL: URL {
    FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
      .appendingPathComponent("palier-beacon-diagnostic", isDirectory: true)
      .appendingPathComponent("journal.jsonl")
  }

  static func append(at: Double, text: String) {
    guard let data = try? JSONSerialization.data(withJSONObject: ["at": at, "text": text]) else {
      return
    }
    let url = fileURL
    do {
      if !FileManager.default.fileExists(atPath: url.path) {
        try FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        // Writable with the screen locked once the phone was unlocked after boot, which the default protection is not guaranteed to be.
        FileManager.default.createFile(
          atPath: url.path,
          contents: nil,
          attributes: [.protectionKey: FileProtectionType.completeUntilFirstUserAuthentication]
        )
      }
      let handle = try FileHandle(forWritingTo: url)
      defer { try? handle.close() }
      try handle.seekToEnd()
      try handle.write(contentsOf: data + Data("\n".utf8))
    } catch {
      // A diagnostic that cannot write keeps running; the JavaScript log still has the line.
    }
  }

  static func read() throws -> [[String: Any]] {
    let url = fileURL
    guard FileManager.default.fileExists(atPath: url.path) else {
      return []
    }
    let content = try String(contentsOf: url, encoding: .utf8)
    return content.split(separator: "\n").compactMap { line in
      try? JSONSerialization.jsonObject(with: Data(line.utf8)) as? [String: Any]
    }
  }

  static func clear() {
    try? FileManager.default.removeItem(at: fileURL)
  }

  static func now() -> Double {
    Date().timeIntervalSince1970 * 1000
  }

  // Whether iOS woke the app in the background for the event, or it was on screen.
  static func appState() -> String {
    switch UIApplication.shared.applicationState {
    case .active: return "app au premier plan"
    case .inactive: return "app inactive"
    default: return "app en arrière-plan"
    }
  }
}
