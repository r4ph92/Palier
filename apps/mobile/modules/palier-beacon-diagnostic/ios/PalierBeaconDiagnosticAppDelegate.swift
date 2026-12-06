import CoreLocation
import ExpoModulesCore
import UIKit

// #14 spike: when iOS relaunches a terminated app for a region event, no diagnostic session exists to receive it.
// This listener journals the region events of that launch; a new session replaces it.
public class PalierBeaconDiagnosticAppDelegate: ExpoAppDelegateSubscriber {
  public func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    if launchOptions?[.location] != nil {
      DiagnosticJournal.append(at: DiagnosticJournal.now(), text: "App relancée par iOS (localisation)")
      RelaunchRegionListener.shared = RelaunchRegionListener()
    }
    return true
  }
}

final class RelaunchRegionListener: NSObject, CLLocationManagerDelegate {
  static var shared: RelaunchRegionListener?

  private let manager = CLLocationManager()

  override init() {
    super.init()
    manager.delegate = self
  }

  // A session started after the relaunch receives the region events itself; two delegates would journal each one twice.
  static func stop() {
    shared?.manager.delegate = nil
    shared = nil
  }

  func locationManager(_ manager: CLLocationManager, didEnterRegion region: CLRegion) {
    DiagnosticJournal.append(at: DiagnosticJournal.now(), text: RegionLine.enter())
  }

  func locationManager(_ manager: CLLocationManager, didExitRegion region: CLRegion) {
    DiagnosticJournal.append(at: DiagnosticJournal.now(), text: RegionLine.exit())
  }

  func locationManager(_ manager: CLLocationManager, didDetermineState state: CLRegionState, for region: CLRegion) {
    DiagnosticJournal.append(at: DiagnosticJournal.now(), text: RegionLine.state(state))
  }
}

// The same wording for a session and for a relaunch, with the app state that tells whether iOS woke the app.
enum RegionLine {
  static func enter() -> String {
    "Entrée dans la région (\(DiagnosticJournal.appState()))"
  }

  static func exit() -> String {
    "Sortie de la région (\(DiagnosticJournal.appState()))"
  }

  static func state(_ state: CLRegionState) -> String {
    let text: String
    switch state {
    case .inside: text = "Dans la région du parking"
    case .outside: text = "Hors de la région du parking"
    default: text = "État de la région inconnu"
    }
    return "\(text) (\(DiagnosticJournal.appState()))"
  }
}
