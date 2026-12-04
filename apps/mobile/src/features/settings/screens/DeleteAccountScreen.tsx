import React, { useState } from 'react';
import { StyleSheet, View, Text, TextInput, Alert, ActivityIndicator } from 'react-native';
import { TriangleAlert, Trash2, ArrowLeft } from 'lucide-react-native';
import { Button } from '@/components/ui/Button';
import { useRouter } from 'expo-router';
import { useTheme, fontFamily } from '@theme';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@store';

export function DeleteAccountScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, isLight } = useTheme();
  const [confirmationText, setConfirmationText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = async () => {
    if (confirmationText !== 'DELETE') {
      Alert.alert('Validation Error', 'Please type DELETE to confirm.');
      return;
    }

    setIsDeleting(true);
    try {
      // 1. Call the secure Edge Function to delete the user
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;

      if (!token) throw new Error('No valid session token found.');

      // Assumes Edge Function deployed at '/delete-account'
      const { error: invokeError } = await supabase.functions.invoke('delete-account', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (invokeError) {
        let errorMessage = invokeError.message || 'Failed to delete account securely.';
        try {
          if ('context' in invokeError && typeof invokeError.context?.json === 'function') {
            const body = await invokeError.context.json();
            if (body?.error) {
              errorMessage = body.error;
            }
          }
        } catch {
          // Keep default message
        }
        throw new Error(errorMessage);
      }

      // 2. Local Cleanup (signOut delegates to unified performSignOutCleanup)
      queryClient.clear();
      await useAuthStore.getState().signOut();

      // 3. Navigate to logged-out screen
      router.replace('/(auth)/welcome');
    } catch (error: any) {
      console.error('Account deletion error:', error);
      Alert.alert('Deletion Failed', error.message || 'An unexpected error occurred.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.bg.void }]}>
      <View style={styles.header}>
        <Text
          style={[styles.headerTitle, { color: colors.text.primary }]}
          onPress={() => router.back()}
        >
          <ArrowLeft color={colors.text.primary} size={24} style={{ marginRight: 12 }} /> Delete
          Account
        </Text>
      </View>

      <View style={styles.content}>
        <View style={styles.warningBox}>
          <TriangleAlert color="#EF4444" size={32} style={styles.warningIcon} />
          <Text style={styles.warningTitle}>This action is permanent</Text>
          <Text
            style={[
              styles.warningText,
              { color: isLight ? '#475569' : 'rgba(255, 255, 255, 0.8)' },
            ]}
          >
            Deleting your account will irreversibly erase your progression, inventory, stats, and
            achievements.
          </Text>
          <Text
            style={[
              styles.warningText,
              { color: isLight ? '#475569' : 'rgba(255, 255, 255, 0.8)' },
            ]}
          >
            Operational support history and legal acceptances are retained and anonymized per our
            privacy policy.
          </Text>
        </View>

        <Text style={[styles.label, { color: colors.text.primary }]}>
          Type "DELETE" to confirm:
        </Text>
        <TextInput
          autoCapitalize="characters"
          editable={!isDeleting}
          placeholder="DELETE"
          placeholderTextColor={colors.text.muted}
          style={[
            styles.input,
            {
              backgroundColor: isLight ? '#F1F5F9' : 'rgba(255, 255, 255, 0.05)',
              borderColor: isLight ? 'rgba(226, 232, 240, 0.9)' : 'rgba(255, 255, 255, 0.1)',
              color: colors.text.primary,
            },
          ]}
          value={confirmationText}
          onChangeText={setConfirmationText}
        />

        <View style={styles.actions}>
          <Button
            disabled={isDeleting}
            style={styles.cancelBtn}
            variant="outline"
            onPress={() => router.back()}
          >
            Cancel
          </Button>
          <Button
            disabled={confirmationText !== 'DELETE' || isDeleting}
            style={styles.deleteBtn}
            variant="primary"
            onPress={handleDelete}
          >
            {isDeleting ? (
              <ActivityIndicator color="#FFFFFF" style={{ marginRight: 8 }} />
            ) : (
              <Trash2 color="#FFFFFF" size={20} style={{ marginRight: 8 }} />
            )}
            {isDeleting ? 'Deleting...' : 'Delete Account'}
          </Button>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    paddingTop: 40,
  },
  headerTitle: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 20,
    flexDirection: 'row',
    alignItems: 'center',
  },
  content: {
    padding: 24,
    flex: 1,
  },
  warningBox: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    marginBottom: 32,
  },
  warningIcon: {
    marginBottom: 12,
  },
  warningTitle: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 18,
    color: '#EF4444',
    marginBottom: 8,
  },
  warningText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 8,
    lineHeight: 20,
  },
  label: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 14,
    marginBottom: 12,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    fontFamily: fontFamily.mono.regular,
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 32,
  },
  actions: {
    gap: 16,
  },
  cancelBtn: {
    borderColor: 'rgba(150, 150, 150, 0.2)',
  },
  deleteBtn: {
    backgroundColor: '#EF4444',
  },
});
