import { useState } from 'react';
import { FlatList, KeyboardAvoidingView, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { FormInput } from '../components/FormInput';
import { LotRow } from '../components/LotRow';
import { MapPanel } from '../components/MapPanel';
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

function Pins({ state, selected, select }: { state: Loaded; selected?: string | null; select: (id: string) => void }) {
  const lots = state.catalog ?? state.lots;
  const located = state.location.status === 'located';
  const target = lots.find(({ lot }) => lot.id === selected)?.lot.location;
  const center = target ?? (state.location.status === 'located' ? state.location.position : lots.find(({ lot }) => lot.location)?.lot.location);
  const region = center ? { ...center, latitudeDelta: 0.019, longitudeDelta: 0.019 } : undefined;
  const colors = useColors();
  return <MapView style={StyleSheet.absoluteFill} {...(region ? { initialRegion: region } : {})}
    showsUserLocation={located} mapPadding={{ top: 0, left: 0, right: 0, bottom: selected === undefined ? 100 : 24 }}>
    {lots.map(({ lot }) => lot.location && <Marker key={lot.id} coordinate={lot.location} title={lot.name} onPress={() => select(lot.id)}>
      <View style={[styles.marker, lot.id === selected && styles.selected, { backgroundColor: lot.freeSpots > 0 ? colors.accent : colors.muted }]}>
        <Text style={{ color: lot.freeSpots > 0 ? colors.onAccent : colors.canvas, fontWeight: '700' }}>P  {Math.max(0, lot.freeSpots)}</Text>
      </View>
    </Marker>)}
  </MapView>;
}

export function GarageMap(props: Props) {
  const [selected, select] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const colors = useColors();
  return <>
    <View style={styles.preview}>
      <Pins state={props.state} select={id => { select(id); setOpen(true); }} />
      <Pressable accessibilityRole="button" accessibilityLabel={i18n.t('arrival.search')} accessibilityHint={i18n.t('arrival.openMap')} onPress={() => setOpen(true)}
        style={[styles.caption, { backgroundColor: colors.surface }]}>
        <Text style={{ color: colors.muted, fontSize: 17 }}>{i18n.t('arrival.search')}</Text>
        <Text style={{ color: colors.accent, fontSize: 20 }}>↗</Text>
      </Pressable>
    </View>
    {open && <GarageSheet {...props} selected={selected} select={select} close={() => setOpen(false)} />}
  </>;
}

type SheetProps = Props & {
  close: () => void; selected: string | null; select: (id: string | null) => void;
};

function GarageSheet({ state, spotHold, refresh, release, close, selected, select }: SheetProps) {
  const [query, search] = useState('');
  const colors = useColors();
  const garage = (state.catalog ?? state.lots).find(({ lot }) => lot.id === selected);
  const back = garage ? () => select(null) : () => { select(null); close(); };
  return <Modal testID="garage-sheet" onRequestClose={back} animationType="fade">
    {/* A modal is a new native root: without its own provider the insets read zero and the top button sits under the status bar. */}
    <SafeAreaProvider>
      <SafeAreaView style={[styles.page, { backgroundColor: colors.canvas }]}>
        <SheetTopBar isGarageOpen={garage !== undefined} onPress={back} />
        <MapPanel map={<View style={styles.page}><Pins key={selected} state={state} selected={selected} select={select} /></View>}>
          {garage ? <FlatList key={garage.lot.id} data={[garage]} contentContainerStyle={styles.search}
            renderItem={() => <LotRow nearbyLot={garage} action={<LotSpotHold lot={garage.lot} spotHold={spotHold} onHeld={refresh} />} />}
            ListHeaderComponent={<HeldSpotSection spotHold={spotHold} onRelease={release} />} />
            : <MapSearch {...{ state, select, query, search }} />}
        </MapPanel>
      </SafeAreaView>
    </SafeAreaProvider>
  </Modal>;
}

function SheetTopBar({ isGarageOpen, onPress }: { readonly isGarageOpen: boolean; readonly onPress: () => void }) {
  return <View style={styles.topBar}>
    <TextButton align="start" label={i18n.t(isGarageOpen ? 'arrival.back' : 'arrival.closeMap')} onPress={onPress} />
  </View>;
}

function MapSearch({ state, select, query, search }: { state: Loaded; select: (id: string) => void; query: string; search: (text: string) => void }) {
  const lots = state.catalog ?? state.lots;
  const colors = useColors();
  const results = lots.filter(({ lot }) => fold(lot.name).includes(fold(query.trim())));
  return <KeyboardAvoidingView behavior="padding" style={styles.page}>
    <View style={[styles.page, styles.search]}>
      <FormInput accessibilityLabel={i18n.t('arrival.search')} placeholder={i18n.t('arrival.search')} value={query} onChangeText={search} returnKeyType="search" />
      <FlatList keyboardShouldPersistTaps="handled" data={results} keyExtractor={({ lot }) => lot.id}
        ListEmptyComponent={<Text style={{ color: colors.muted }}>{i18n.t('arrival.empty')}</Text>}
        renderItem={({ item }) => <TextButton align="start" label={item.lot.name} onPress={() => select(item.lot.id)} />} />
    </View>
  </KeyboardAvoidingView>;
}

function fold(text: string) { return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
const styles = StyleSheet.create({
  preview: { flex: 1, minHeight: 70 },
  selected: { borderColor: '#FFBE48', borderWidth: 3 },
  marker: { paddingVertical: 7, paddingHorizontal: 12, borderRadius: 16, borderWidth: 2, borderColor: 'white' },
  caption: { position: 'absolute', left: 20, right: 20, bottom: 40, minHeight: 50, paddingHorizontal: 18, borderRadius: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', boxShadow: '0 3px 14px #00000026' },
  page: { flex: 1 },
  topBar: { paddingHorizontal: 16 },
  search: { padding: 16, gap: 8, paddingTop: 0 },
});
