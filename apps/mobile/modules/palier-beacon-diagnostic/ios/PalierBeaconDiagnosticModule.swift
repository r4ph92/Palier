import CoreLocation
import ExpoModulesCore
import UIKit

// #14 spike, development builds only: ranges one lot of the platform region and keeps the app alive in the background,
// so the diagnostic screen can measure survival with the screen locked and how fast the nearest aisle switches.
// It can then stop keeping the app alive and keep only region monitoring, to check that leaving the lot wakes the app.
// Not the production module of the bridge contract (#19).
public class PalierBeaconDiagnosticModule: Module {
  private var ranger: BeaconRanger?

  public func definition() -> ModuleDefinition {
    Name("PalierBeaconDiagnostic")

    Events("onRanging", "onStatus")

    AsyncFunction("start") { (uuid: String, major: Int) in
      guard let proximityUUID = UUID(uuidString: uuid) else {
        throw InvalidBeaconUUIDException(uuid)
      }
      guard let beaconMajor = CLBeaconMajorValue(exactly: major) else {
        throw InvalidBeaconMajorException(major)
      }
      self.ranger?.stop()
      RelaunchRegionListener.stop()
      DiagnosticJournal.clear()
      weak let module = self
      let ranger = BeaconRanger(uuid: proximityUUID, major: beaconMajor) { name, body in
        module?.sendEvent(name, body)
      }
      self.ranger = ranger
      ranger.start()
    }.runOnQueue(.main)

    AsyncFunction("stop") {
      self.ranger?.stop()
      self.ranger = nil
    }.runOnQueue(.main)

    // As after the presumption: the app may be suspended, only region monitoring can wake it.
    AsyncFunction("stopKeepAlive") {
      self.ranger?.stopKeepAlive()
    }.runOnQueue(.main)

    AsyncFunction("readJournal") { () -> [[String: Any]] in
      try DiagnosticJournal.read()
    }.runOnQueue(.main)

    OnDestroy {
      let ranger = self.ranger
      DispatchQueue.main.async {
        ranger?.stop()
      }
    }
  }
}

final class InvalidBeaconUUIDException: GenericException<String>, @unchecked Sendable {
  override var reason: String {
    "Invalid beacon UUID: \(param)"
  }
}

final class InvalidBeaconMajorException: GenericException<Int>, @unchecked Sendable {
  override var reason: String {
    "Beacon major must be between 0 and 65535, got \(param)"
  }
}

final class BeaconRanger: NSObject, CLLocationManagerDelegate {
  private let manager = CLLocationManager()
  private let constraint: CLBeaconIdentityConstraint
  private let region: CLBeaconRegion
  private let send: (String, [String: Any]) -> Void
  private var observers: [NSObjectProtocol] = []
  private var isStarted = false
  private var isKeepingAlive = false
  private var heartbeat: Timer?

  init(uuid: UUID, major: CLBeaconMajorValue, send: @escaping (String, [String: Any]) -> Void) {
    constraint = CLBeaconIdentityConstraint(uuid: uuid, major: major)
    region = CLBeaconRegion(beaconIdentityConstraint: constraint, identifier: RegionLine.identifier)
    self.send = send
    super.init()
    manager.delegate = self
  }

  func start() {
    // Location updates keep the process running with the screen locked; ranging alone stops a few seconds after the app leaves the foreground.
    manager.allowsBackgroundLocationUpdates = true
    manager.pausesLocationUpdatesAutomatically = false
    manager.showsBackgroundLocationIndicator = true
    manager.desiredAccuracy = kCLLocationAccuracyHundredMeters
    manager.requestAlwaysAuthorization()
    manager.startUpdatingLocation()
    if CLLocationManager.isMonitoringAvailable(for: CLBeaconRegion.self) {
      region.notifyEntryStateOnDisplay = true
      manager.startMonitoring(for: region)
    } else {
      status("Surveillance de région indisponible sur cet appareil")
    }
    manager.startRangingBeacons(satisfying: constraint)
    isStarted = true
    isKeepingAlive = true
    observeAppState()
    status("Ranging démarré")
  }

  func stop() {
    isStarted = false
    isKeepingAlive = false
    heartbeat?.invalidate()
    heartbeat = nil
    manager.stopRangingBeacons(satisfying: constraint)
    manager.stopMonitoring(for: region)
    manager.stopUpdatingLocation()
    manager.allowsBackgroundLocationUpdates = false
    observers.forEach { NotificationCenter.default.removeObserver($0) }
    observers = []
  }

  func stopKeepAlive() {
    guard isStarted else {
      return
    }
    manager.stopRangingBeacons(satisfying: constraint)
    manager.stopUpdatingLocation()
    manager.allowsBackgroundLocationUpdates = false
    isKeepingAlive = false
    status("Localisation en arrière-plan arrêtée, surveillance de région maintenue (\(RegionLine.access(manager)))")
    // A line every 5 s while the app runs in the background: a gap well past iOS's ~10 s grace period before
    // "Sortie de la région" proves the app was suspended, then woken by the exit.
    heartbeat = Timer.scheduledTimer(withTimeInterval: 5, repeats: true) { [weak self] _ in
      if UIApplication.shared.applicationState == .background {
        self?.status("Toujours actif en arrière-plan")
      }
    }
  }

  func locationManager(_ manager: CLLocationManager, didRange beacons: [CLBeacon], satisfying constraint: CLBeaconIdentityConstraint) {
    send("onRanging", [
      "at": now(),
      "beacons": beacons.map { beacon in
        [
          "major": beacon.major.intValue,
          "minor": beacon.minor.intValue,
          "proximity": proximityName(beacon.proximity),
          "accuracy": beacon.accuracy,
          "rssi": beacon.rssi,
        ] as [String: Any]
      },
    ])
  }

  func locationManager(_ manager: CLLocationManager, didFailRangingFor beaconConstraint: CLBeaconIdentityConstraint, error: Error) {
    status("Échec du ranging : \(error.localizedDescription)")
  }

  func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
    let authorization = manager.authorizationStatus
    status("Autorisation de localisation : \(RegionLine.authorizationName(authorization))")
    // On the first launch, ranging started before the person answered the prompt; start it again once they grant access.
    if isKeepingAlive && (authorization == .authorizedAlways || authorization == .authorizedWhenInUse) {
      manager.startUpdatingLocation()
      manager.startRangingBeacons(satisfying: constraint)
    }
  }

  func locationManager(_ manager: CLLocationManager, didDetermineState state: CLRegionState, for region: CLRegion) {
    if RegionLine.isDiagnostic(region) {
      status(RegionLine.state(state))
    }
  }

  func locationManager(_ manager: CLLocationManager, didEnterRegion region: CLRegion) {
    if RegionLine.isDiagnostic(region) {
      status(RegionLine.enter())
    }
  }

  func locationManager(_ manager: CLLocationManager, didExitRegion region: CLRegion) {
    if RegionLine.isDiagnostic(region) {
      status(RegionLine.exit())
    }
  }

  func locationManager(_ manager: CLLocationManager, monitoringDidFailFor region: CLRegion?, withError error: Error) {
    status("Échec de la surveillance de région : \(error.localizedDescription)")
  }

  func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
    status("Erreur de localisation : \(error.localizedDescription)")
  }

  private func observeAppState() {
    let events: [(Notification.Name, String)] = [
      (UIApplication.didEnterBackgroundNotification, "App en arrière-plan"),
      (UIApplication.willEnterForegroundNotification, "App au premier plan"),
      (UIApplication.protectedDataWillBecomeUnavailableNotification, "Écran verrouillé"),
      (UIApplication.protectedDataDidBecomeAvailableNotification, "Écran déverrouillé"),
    ]
    observers = events.map { name, text in
      NotificationCenter.default.addObserver(forName: name, object: nil, queue: .main) { [weak self] _ in
        self?.status(text)
      }
    }
  }

  // Also written to the journal file, which outlives the JavaScript log if iOS terminates the app.
  private func status(_ text: String) {
    let at = now()
    DiagnosticJournal.append(at: at, text: text)
    send("onStatus", ["at": at, "text": text])
  }

  private func now() -> Double {
    Date().timeIntervalSince1970 * 1000
  }

  private func proximityName(_ proximity: CLProximity) -> String {
    switch proximity {
    case .immediate: return "immediate"
    case .near: return "near"
    case .far: return "far"
    default: return "unknown"
    }
  }
}
