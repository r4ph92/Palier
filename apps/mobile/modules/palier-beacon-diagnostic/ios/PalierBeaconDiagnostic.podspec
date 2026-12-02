Pod::Spec.new do |s|
  s.name           = 'PalierBeaconDiagnostic'
  s.version        = '0.1.0'
  s.summary        = 'Beacon ranging diagnostic for the #14 spike'
  s.description    = 'Ranges the Palier beacon region and keeps the app alive in the background, in development builds only.'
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
