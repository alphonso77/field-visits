import type { Visit } from '@field-visits/shared';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { api } from './src/api';
import { useChangeEvents } from './src/useChangeEvents';

const isCheckedIn = (v: Visit) => v.checkedInAt !== null && v.checkedOutAt === null;

function Screen() {
  const [rows, setRows] = useState<Visit[]>([]);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    api
      .listVisits()
      .then((next) => {
        setRows(next);
        setError(null);
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  useEffect(load, [load]);

  // Live updates: refetch whenever the API signals a change (no-op when they are off).
  useChangeEvents(
    '/api/v1/visits/events',
    'visits-changed',
    useCallback(() => {
      api
        .listVisits()
        .then((next) =>
          setRows((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next)),
        )
        .catch(() => {});
    }, []),
  );

  async function add() {
    if (!name.trim()) return;
    try {
      const created = await api.createVisit({ name });
      setRows((prev) => [created, ...prev]);
      setName('');
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  function toggleCheck(row: Visit) {
    (isCheckedIn(row) ? api.checkOut(row.id) : api.checkIn(row.id))
      .then((updated) => setRows((prev) => prev.map((r) => (r.id === updated.id ? updated : r))))
      .catch((e: Error) => setError(e.message));
  }

  const checkedIn = rows
    .filter(isCheckedIn)
    .sort((a, b) => (a.checkedInAt as string).localeCompare(b.checkedInAt as string));

  function confirmDelete(row: Visit) {
    Alert.alert('Delete?', row.name, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          api
            .deleteVisit(row.id)
            .then(() => setRows((prev) => prev.filter((r) => r.id !== row.id)))
            .catch((e: Error) => setError(e.message)),
      },
    ]);
  }

  const time = (iso: string) =>
    new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

  const header = (
    <View>
      <Text style={styles.title}>field-visits</Text>
      <View style={styles.addRow}>
        <TextInput
          style={styles.input}
          value={name}
          onChangeText={setName}
          placeholder="New visit"
          placeholderTextColor="#9ca3af"
          accessibilityLabel="New visit name"
          returnKeyType="done"
          onSubmitEditing={add}
        />
        <Pressable
          style={[styles.btn, styles.btnPrimary, !name.trim() && styles.btnDisabled]}
          disabled={!name.trim()}
          onPress={add}
        >
          <Text style={styles.btnPrimaryText}>Add</Text>
        </Pressable>
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Text style={styles.heading}>Checked in now ({checkedIn.length})</Text>
      <View style={styles.liveCard}>
        {checkedIn.length === 0 ? (
          <Text style={styles.muted}>Nobody is checked in.</Text>
        ) : (
          checkedIn.map((v, i) => (
            <View key={v.id} style={[styles.liveRow, i > 0 && styles.liveRowDivider]}>
              <View style={styles.dot} />
              <Text style={styles.liveName} numberOfLines={1}>
                {v.name}
              </Text>
              <Text style={styles.liveTime}>since {time(v.checkedInAt as string)}</Text>
            </View>
          ))
        )}
      </View>

      <Text style={styles.heading}>All visits</Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <FlatList
        data={rows}
        keyExtractor={(r) => String(r.id)}
        onRefresh={load}
        refreshing={false}
        ListHeaderComponent={header}
        ListEmptyComponent={<Text style={styles.muted}>No visits yet. Add one above.</Text>}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => {
          const isIn = isCheckedIn(item);
          return (
            <View style={styles.card}>
              <View style={styles.cardText}>
                <Text style={styles.itemName} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={styles.muted}>
                  {isIn
                    ? `Checked in ${time(item.checkedInAt as string)}`
                    : item.checkedOutAt
                      ? `Left ${time(item.checkedOutAt)}`
                      : 'Not checked in'}
                </Text>
              </View>
              <Pressable
                style={[styles.btn, isIn ? styles.btnOut : styles.btnIn]}
                onPress={() => toggleCheck(item)}
              >
                <Text style={isIn ? styles.btnOutText : styles.btnInText}>
                  {isIn ? 'Check out' : 'Check in'}
                </Text>
              </Pressable>
              <Pressable
                style={styles.deleteBtn}
                accessibilityLabel={`Delete ${item.name}`}
                onPress={() => confirmDelete(item)}
              >
                <Text style={styles.deleteText}>Delete</Text>
              </Pressable>
            </View>
          );
        }}
      />
      <StatusBar style="auto" />
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <Screen />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f3f4f6' },
  listContent: { paddingHorizontal: 16, paddingBottom: 32 },
  title: { fontSize: 28, fontWeight: '700', marginTop: 12, marginBottom: 16 },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: {
    flex: 1,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
  },
  heading: {
    fontSize: 13,
    fontWeight: '700',
    color: '#6b7280',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: 24,
    marginBottom: 8,
  },
  muted: { fontSize: 13, color: '#6b7280' },
  error: { color: '#b00020', marginTop: 8 },
  btn: { borderRadius: 10, paddingHorizontal: 14, paddingVertical: 11, alignItems: 'center' },
  btnPrimary: { backgroundColor: '#2563eb' },
  btnPrimaryText: { color: '#fff', fontWeight: '600', fontSize: 16 },
  btnDisabled: { opacity: 0.4 },
  btnIn: { backgroundColor: '#16a34a' },
  btnInText: { color: '#fff', fontWeight: '600' },
  btnOut: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#d1d5db' },
  btnOutText: { color: '#111827', fontWeight: '600' },
  liveCard: {
    backgroundColor: '#ecfdf5',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#a7f3d0',
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  liveRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  liveRowDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#a7f3d0' },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#16a34a' },
  liveName: { flex: 1, fontSize: 16, fontWeight: '600' },
  liveTime: { fontSize: 13, color: '#047857' },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  cardText: { flex: 1 },
  itemName: { fontSize: 16, fontWeight: '600', marginBottom: 2 },
  deleteBtn: { paddingHorizontal: 6, paddingVertical: 10 },
  deleteText: { color: '#b00020', fontWeight: '600' },
});
