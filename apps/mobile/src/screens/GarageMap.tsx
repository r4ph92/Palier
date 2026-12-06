import { useState } from 'react';
import { FlatList, KeyboardAvoidingView, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { FormInput } from '../components/FormInput';
import { LotRow } from '../components/LotRow';
import { ScreenFrame } from '../components/ScreenFrame';
import { TextButton } from '../components/TextButton';
import { i18n } from '../i18n/i18n';
import type { LotsState } from '../lots/useLots';
import type { SpotHoldController } from '../spotHolds/useSpotHold';
import { useColors } from '../theme/useColors';
import { HeldSpotSection } from './HeldSpotSection';
import type { ReleaseCallbacks } from '../spotHolds/spotHoldRequests';
import { LotSpotHold } from './LotSpotHold';

type Loaded = Extract<LotsState, { status: 'loaded' }>;
interface Props { state: Loaded; spotHold: SpotHoldController; refresh: () => void; release: ReleaseCallbacks }

function Pins({ state, interactive, select }: { state: Loaded; interactive: boolean; select?: (id: string) => void }) {
  const lots = state.catalog ?? state.lots;
  const located = state.location.status === 'located';
  const center = state.location.status === 'located' ? state.location.position : lots.find(({ lot }) => lot.location)?.lot.location;
  const region = center ? { ...center, latitudeDelta: 0.075, longitudeDelta: 0.075 } : undefined;
  return <MapView style={StyleSheet.absoluteFill} {...(region ? { initialRegion: region } : {})}
    showsUserLocation={located} scrollEnabled={interactive} zoomEnabled={interactive} rotateEnabled={interactive} pitchEnabled={interactive}>
    {lots.map(({ lot }) => lot.location && <Marker key={lot.id} coordinate={lot.location} title={lot.name} onPress={() => select?.(lot.id)} />)}
  </MapView>;
}

export function GarageMap(props: Props) {
  const [open, setOpen] = useState(false);
  return <>
    <MapPreview state={props.state} onOpen={() => setOpen(true)} />
    {open && <GarageSheet {...props} close={() => setOpen(false)} />}
  </>;
}

function GarageSheet({ state, spotHold, refresh, release, close }: Props & { close: () => void }) {
  const [selected, select] = useState<string | null>(null);
  const [query, search] = useState('');
  const colors = useColors();
  const garage = (state.catalog ?? state.lots).find(({ lot }) => lot.id === selected);
  const back = garage ? () => select(null) : close;
  return <Modal testID="garage-sheet" onRequestClose={back} animationType="fade">
    {/* A modal is a new native root: without its own provider the insets read zero and the top button sits under the status bar. */}
    <SafeAreaProvider>
      <SafeAreaView style={[styles.page, { backgroundColor: colors.canvas }]}>
        <SheetTopBar isGarageOpen={garage !== undefined} onPress={back} />
        {garage ? <ScreenFrame>
          <LotRow nearbyLot={garage} action={<LotSpotHold lot={garage.lot} spotHold={spotHold} onHeld={refresh} />} />
          <HeldSpotSection spotHold={spotHold} onRelease={release} />
        </ScreenFrame> : <MapSearch {...{ state, select, query, search }} />}
      </SafeAreaView>
    </SafeAreaProvider>
  </Modal>;
}

function SheetTopBar({ isGarageOpen, onPress }: { readonly isGarageOpen: boolean; readonly onPress: () => void }) {
  return <View style={styles.topBar}>
    <TextButton align="start" label={i18n.t(isGarageOpen ? 'arrival.back' : 'arrival.closeMap')} onPress={onPress} />
  </View>;
}

function MapPreview({ state, onOpen }: { state: Loaded; onOpen: () => void }) {
  const colors = useColors();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={i18n.t('arrival.openMap')} onPress={onOpen} style={styles.preview}>
      <View pointerEvents="none" accessibilityElementsHidden style={StyleSheet.absoluteFill}><Pins state={state} interactive={false} /></View>
      <Text style={[styles.caption, { backgroundColor: colors.surface, color: colors.accent }]}>{i18n.t('arrival.openMap')} ↗</Text>
    </Pressable>
  );
}

function MapSearch({ state, select, query, search }: { state: Loaded; select: (id: string) => void; query: string; search: (text: string) => void }) {
  const lots = state.catalog ?? state.lots;
  const colors = useColors();
  const results = lots.filter(({ lot }) => fold(lot.name).includes(fold(query.trim())));
  return <KeyboardAvoidingView behavior="padding" style={styles.page}>
    <View style={styles.page}><Pins state={state} interactive select={select} /></View>
    <View style={[styles.search, { backgroundColor: colors.surface }]}>
      <FormInput accessibilityLabel={i18n.t('arrival.search')} placeholder={i18n.t('arrival.search')} value={query} onChangeText={search} returnKeyType="search" />
      <FlatList keyboardShouldPersistTaps="handled" data={results} keyExtractor={({ lot }) => lot.id}
        ListEmptyComponent={<Text style={{ color: colors.muted }}>{i18n.t('arrival.empty')}</Text>}
        renderItem={({ item }) => <TextButton align="start" label={item.lot.name} onPress={() => select(item.lot.id)} />} />
    </View>
  </KeyboardAvoidingView>;
}

function fold(text: string) { return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
const styles = StyleSheet.create({
  preview: { height: 175, marginVertical: 12, borderRadius: 20, overflow: 'hidden', alignItems: 'flex-start', justifyContent: 'flex-start' },
  caption: { margin: 12, padding: 10, borderRadius: 12, overflow: 'hidden', fontWeight: '600' },
  page: { flex: 1 },
  topBar: { paddingHorizontal: 16 },
  search: { padding: 16, gap: 8, maxHeight: '42%' },
});
