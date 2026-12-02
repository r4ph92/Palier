import { useState } from 'react';
import { Modal, Text, View } from 'react-native';
import type { ReceiptClient } from '../api/ReceiptClient';
import { i18n } from '../i18n/i18n';
import { useReceiptList } from '../receipts/useReceipts';
import { typography } from '../theme/typography';
import { useColors } from '../theme/useColors';
import { ReceiptRow, ReceiptsStateMessage } from './ReceiptsScreen';
import { ReceiptScreen } from './ReceiptScreen';
import { SafeAreaProvider } from 'react-native-safe-area-context';

export function RecentTransactions({ client }: { client: ReceiptClient }) {
  const controller = useReceiptList(client);
  const [id, setId] = useState<string | null>(null);
  const colors = useColors();
  const rows = controller.state.status === 'loaded' ? controller.state.value.slice(0, 3) : [];
  return <View style={{ gap: 8, marginVertical: 16 }}>
    <Text accessibilityRole="header" style={[typography.lotName, { color: colors.ink }]}>{i18n.t('arrival.recent')}</Text>
    {rows.length ? rows.map(receipt => <ReceiptRow key={receipt.sessionId} receipt={receipt} onOpen={() => setId(receipt.sessionId)} />)
      : <ReceiptsStateMessage controller={controller} />}
    {id && <Modal onRequestClose={() => setId(null)}><SafeAreaProvider><ReceiptScreen client={client} sessionId={id} onBack={() => setId(null)} /></SafeAreaProvider></Modal>}
  </View>;
}
