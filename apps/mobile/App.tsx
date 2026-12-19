import type { Visit } from '@field-visits/shared';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Button, FlatList, StyleSheet, Text, TextInput, View } from 'react-native';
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

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.title}>field-visits</Text>
      <View style={styles.row}>
        <TextInput
          style={styles.input}
          value={name}
          onChangeText={setName}
          placeholder="New visit"
          accessibilityLabel="New visit name"
          onSubmitEditing={add}
        />
        <Button title="Add" onPress={add} />
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Text style={styles.heading}>Checked in now ({checkedIn.length})</Text>
      {checkedIn.length === 0 ? <Text style={styles.small}>Nobody is checked in.</Text> : null}
      {checkedIn.map((v) => (
        <Text key={v.id} style={styles.item}>
          {v.name}{' '}
          <Text style={styles.small}>
            since {new Date(v.checkedInAt as string).toLocaleTimeString()}
          </Text>
        </Text>
      ))}
      <Text style={styles.heading}>All visits</Text>
      <FlatList
        data={rows}
        keyExtractor={(r) => String(r.id)}
        onRefresh={load}
        refreshing={false}
        renderItem={({ item }) => (
          <View style={styles.itemRow}>
            <Text style={styles.item}>
              {item.name}{' '}
              <Text style={styles.small}>{new Date(item.createdAt).toLocaleString()}</Text>
            </Text>
            <Button
              title={isCheckedIn(item) ? 'Check out' : 'Check in'}
              onPress={() => toggleCheck(item)}
            />
            <Button title="Delete" color="#b00020" onPress={() => confirmDelete(item)} />
          </View>
        )}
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
  container: { flex: 1, paddingHorizontal: 16, backgroundColor: '#fff' },
  title: { fontSize: 24, fontWeight: '600', marginVertical: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  input: { flex: 1, borderWidth: 1, borderColor: '#ccc', borderRadius: 6, padding: 10 },
  itemRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  item: { flex: 1, paddingVertical: 8, fontSize: 16 },
  small: { fontSize: 12, color: '#777' },
  heading: { fontSize: 18, fontWeight: '600', marginTop: 12, marginBottom: 4 },
  error: { color: '#b00020', marginBottom: 8 },
});
