import CoreLocation
import ExpoModulesCore

// #19: ranges the beacons of the driver's lot while the app runs and sends every ranging to JavaScript,
// where BeaconPositioningModule picks the aisle. Screen on only (decision 055): no background location, no region monitoring.
public class PalierPositioningModule: Module {
  private var ranger: AisleRanger?

  public func definition() -> ModuleDefinition {
    Name("PalierPositioning")

    Events("onRanging")

    AsyncFunction("startRanging") { (uuid: String, major: Int) in
      guard let proximityUUID = UUID(uuidString: uuid) else {
        throw InvalidLotUUIDException(uuid)
      }
      guard let beaconMajor = CLBeaconMajorValue(exactly: major) else {
        throw InvalidLotMajorException(major)
      }
      self.ranger?.stop()
      let constraint = CLBeaconIdentityConstraint(uuid: proximityUUID, major: beaconMajor)
      weak let module = self
      let ranger = AisleRanger(constraint: constraint) { body in
        module?.sendEvent("onRanging", body)
      }
      self.ranger = ranger
      ranger.start()
    }.runOnQueue(.main)

    AsyncFunction("stopRanging") {
      self.ranger?.stop()
      self.ranger = nil
    }.runOnQueue(.main)

    OnDestroy {
      let ranger = self.ranger
      DispatchQueue.main.async {
        ranger?.stop()
      }
    }
  }
}

final class InvalidLotUUIDException: GenericException<String>, @unchecked Sendable {
  override var reason: String {
    "Invalid beacon UUID: \(param)"
  }
}

final class InvalidLotMajorException: GenericException<Int>, @unchecked Sendable {
  override var reason: String {
    "Beacon major must be between 0 and 65535, got \(param)"
  }
}

final class AisleRanger: NSObject, CLLocationManagerDelegate {
  private let manager = CLLocationManager()
  private let constraint: CLBeaconIdentityConstraint
  private let send: ([String: Any]) -> Void
  private var isRanging = false

  init(constraint: CLBeaconIdentityConstraint, send: @escaping ([String: Any]) -> Void) {
    self.constraint = constraint
    self.send = send
    super.init()
    manager.delegate = self
  }

  func start() {
    isRanging = true
    if !CLLocationManager.isRangingAvailable() {
      NSLog("Palier positioning: beacon ranging is not available on this device")
    }
    if manager.authorizationStatus == .notDetermined {
      manager.requestWhenInUseAuthorization()
    }
    manager.startRangingBeacons(satisfying: constraint)
  }

  func stop() {
    isRanging = false
    manager.stopRangingBeacons(satisfying: constraint)
  }

  // Ranging started before the person answered the location prompt: start it again once they grant access.
  func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
    let authorization = manager.authorizationStatus
    if isRanging && (authorization == .authorizedAlways || authorization == .authorizedWhenInUse) {
      manager.startRangingBeacons(satisfying: constraint)
    }
  }

  func locationManager(_ manager: CLLocationManager, didRange beacons: [CLBeacon], satisfying constraint: CLBeaconIdentityConstraint) {
    send([
      "at": Date().timeIntervalSince1970 * 1000,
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

  // The app keeps its guidance sentence; the Xcode console says why no aisle shows (location denied, Bluetooth off).
  func locationManager(_ manager: CLLocationManager, didFailRangingFor beaconConstraint: CLBeaconIdentityConstraint, error: Error) {
    NSLog("Palier positioning: ranging failed: \(error.localizedDescription)")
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
