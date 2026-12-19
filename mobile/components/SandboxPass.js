import React, { useState } from 'react';
import { View, Text, Button, Alert } from 'react-native';
import { router } from 'expo-router';
import { apiService } from '../services/api';
import { theme } from '../theme';

export default function SandboxPass({ method }) {
  const [busy, setBusy] = useState(false);
  const confirm = async () => {
    setBusy(true);
    try {
      const result = await apiService.initiateCheckout(method);
      if (!result.ok || result.data?.status !== 'success') {
        Alert.alert('Sandbox unavailable', result.data?.error || 'Unable to confirm this test.');
        return;
      }
      router.replace({ pathname: '/payment-success', params: { tran_id: result.data.transaction_id } });
    } catch {
      Alert.alert('Unable to confirm', 'Check your profile before retrying.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 28, gap: 18, backgroundColor: 'white' }}>
      <Text style={{ color: theme.colors.primary }}>{method} · Development sandbox</Text>
      <Text style={{ fontWeight: 'bold', fontSize: 24 }}>90 days of Pro · ৳599</Text>
      <Text>Testing only. No money will be charged. Live payments are unavailable here.</Text>
      <Button color={theme.colors.primary} disabled={busy} onPress={confirm} title={busy ? 'Checking…' : 'Simulate pass activation'} />
      <Button disabled={busy} title="Cancel" onPress={() => router.back()} />
    </View>
  );
}
