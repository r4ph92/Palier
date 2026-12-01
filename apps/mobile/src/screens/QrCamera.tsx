import { CameraView, useCameraPermissions } from 'expo-camera';
import { useEffect, useRef, useState } from 'react';
import { AppState, Linking, StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../components/PrimaryButton';
import { i18n } from '../i18n/i18n';

export function useCameraAccess() {
  const [permission, request, refresh] = useCameraPermissions();
  const requested = useRef(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (permission?.status === 'undetermined' && !requested.current) {
      requested.current = true;
      void request().catch(() => setFailed(true));
    }
  }, [permission, request]);
  useEffect(() => {
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') void refresh().catch(() => setFailed(true));
    });
    return () => listener.remove();
  }, [refresh]);
  const authorize = () => void (permission?.canAskAgain ? request() : Linking.openSettings()).catch(() => setFailed(true));
  return { permission, authorize, failed, setFailed };
}

export function QrCamera({ onCode, onManual, access }: { onCode: (code: string) => void; onManual: () => void; access: ReturnType<typeof useCameraAccess> }) {
  const { permission, failed, setFailed } = access;
  const scanned = useRef(false);
  return <View style={styles.container}>
    {permission?.granted && !failed ? <CameraView testID="arrival-camera" style={StyleSheet.absoluteFill} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
      onMountError={() => setFailed(true)} onBarcodeScanned={({ data }) => {
        if (!scanned.current && data.trim()) { scanned.current = true; onCode(data); }
      }} /> : null}
    <View pointerEvents="none" style={styles.guide} />
    <View style={styles.controls}>
      <Text accessibilityRole="header" style={styles.title}>{i18n.t(failed ? 'arrival.cameraFailed' : 'scan.title')}</Text>
      <PrimaryButton label={i18n.t('arrival.manual')} onPress={onManual} />
    </View>
  </View>;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#101A1D', alignItems: 'center', justifyContent: 'center', minHeight: 280 },
  guide: { width: '58%', maxWidth: 260, aspectRatio: 1, borderRadius: 22, borderWidth: 2, borderColor: '#FFFFFF' },
  controls: { alignSelf: 'stretch', padding: 16, gap: 4, backgroundColor: '#101A1DEB' },
  title: { textAlign: 'center', color: '#FFFFFF', fontSize: 20, fontWeight: '600' },
});
