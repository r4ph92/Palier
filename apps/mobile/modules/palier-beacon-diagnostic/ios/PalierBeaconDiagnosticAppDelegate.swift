import CoreLocation
import ExpoModulesCore
import UIKit

// #14 spike: when iOS relaunches a terminated app for a region event, no diagnostic session exists to receive it.
// This listener journals the diagnostic region's events in that process; a new session replaces it.
// Debug builds only: the module is autolinked into release builds too, where it must do nothing on its own.
public class PalierBeaconDiagnosticAppDelegate: ExpoAppDelegateSubscriber {
  public func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    #if DEBUG
    let relaunchedForLocation = launchOptions?[.location] != nil
    // Also on a launch from the icon after iOS terminated the app, so an exit that follows is not lost.
    if relaunchedForLocation || RelaunchRegionListener.isMonitoringDiagnosticRegion() {
      let listener = RelaunchRegionListener()
      let reason = relaunchedForLocation ? "App relancée par iOS (localisation)" : "App lancée, surveillance de région du diagnostic active"
      DiagnosticJournal.append(at: DiagnosticJournal.now(), text: "\(reason), \(RegionLine.access(listener.manager))")
      RelaunchRegionListener.shared = listener
    }
    #endif
    return true
  }
}

final class RelaunchRegionListener: NSObject, CLLocationManagerDelegate {
  static var shared: RelaunchRegionListener?

  let manager = CLLocationManager()

  override init() {
    super.init()
    manager.delegate = self
  }

  static func isMonitoringDiagnosticRegion() -> Bool {
    CLLocationManager().monitoredRegions.contains(where: RegionLine.isDiagnostic)
  }

  // A session started after the relaunch receives the region events itself; two delegates would journal each one twice.
  static func stop() {
    shared?.manager.delegate = nil
    shared = nil
  }

  func locationManager(_ manager: CLLocationManager, didEnterRegion region: CLRegion) {
    journal(region, RegionLine.enter())
  }

  func locationManager(_ manager: CLLocationManager, didExitRegion region: CLRegion) {
    journal(region, RegionLine.exit())
  }

  func locationManager(_ manager: CLLocationManager, didDetermineState state: CLRegionState, for region: CLRegion) {
    journal(region, RegionLine.state(state))
  }

  private func journal(_ region: CLRegion, _ text: String) {
    if RegionLine.isDiagnostic(region) {
      DiagnosticJournal.append(at: DiagnosticJournal.now(), text: text)
    }
  }
}

// The same wording for a session and for a relaunch, with the app state that tells whether iOS woke the app.
enum RegionLine {
  static let identifier = "palier-beacon-diagnostic"

  // Region events reach every location manager of the app; only the diagnostic's own region is journaled.
  static func isDiagnostic(_ region: CLRegion) -> Bool {
    region.identifier == identifier
  }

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

  // Beacon region monitoring needs "Toujours" and precise location; without them, no exit is not a failure of iOS.
  static func access(_ manager: CLLocationManager) -> String {
    let accuracy = manager.accuracyAuthorization == .fullAccuracy ? "précise" : "approximative"
    return "autorisation \(authorizationName(manager.authorizationStatus)), position \(accuracy)"
  }

  static func authorizationName(_ status: CLAuthorizationStatus) -> String {
    switch status {
    case .authorizedAlways: return "toujours"
    case .authorizedWhenInUse: return "pendant l'utilisation"
    case .denied: return "refusée"
    case .restricted: return "restreinte"
    default: return "pas encore demandée"
    }
  }
}
