Pod::Spec.new do |s|
  s.name           = 'PalierPositioning'
  s.version        = '0.1.0'
  s.summary        = 'Ranges the beacons of the driver’s lot (#19)'
  s.description    = 'Ranges the Palier beacons of one lot while the app runs and sends each ranging to JavaScript.'
  s.author         = 'Palier'
  s.homepage       = 'https://github.com/r4ph92/Palier'
  s.platforms      = {
    :ios => '16.4'
  }
  s.source         = { git: 'https://github.com/r4ph92/Palier.git' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
  }

  s.source_files = '**/*.swift'
end
