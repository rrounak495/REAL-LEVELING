import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { useRouter as useExpoRouter } from 'expo-router';
import { useCreateTicket } from '../hooks/useSupport';
import { colors, fontFamily, spacing, radius } from '@/theme';

export function CreateTicketScreen() {
  const router = useExpoRouter();
  const { mutateAsync: createTicket, isPending } = useCreateTicket();

  const [category, setCategory] = useState('General Inquiry');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async () => {
    if (!subject.trim()) {
      setError('Please enter a subject.');
      return;
    }
    if (!description.trim()) {
      setError('Please provide a description of your issue.');
      return;
    }

    setError('');

    try {
      const ticket = await createTicket({
        category,
        subject: subject.trim(),
        description: description.trim(),
      });
      router.replace(`/(app)/profile/support/tickets/${ticket.id}`);
    } catch (err: any) {
      setError(err.message || 'Failed to create ticket. Please try again.');
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.container}
    >
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Create Support Ticket</Text>
        <Text style={styles.subtitle}>
          Describe your issue below and our team will get back to you.
        </Text>

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        <View style={styles.formGroup}>
          <Text style={styles.label}>Category</Text>
          <View style={styles.categoryContainer}>
            {['General Inquiry', 'Bug Report', 'Billing', 'Feedback'].map((cat) => (
              <TouchableOpacity
                key={cat}
                disabled={isPending}
                style={[
                  styles.categoryChip,
                  category === cat && styles.categoryChipSelected,
                  isPending && { opacity: 0.5 },
                ]}
                onPress={() => setCategory(cat)}
              >
                <Text
                  style={[
                    styles.categoryChipText,
                    category === cat && styles.categoryChipTextSelected,
                  ]}
                >
                  {cat}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.formGroup}>
          <View style={styles.labelRow}>
            <Text style={styles.label}>Subject</Text>
            <Text style={styles.charCount}>{subject.length}/100</Text>
          </View>
          <View style={styles.inputContainer}>
            <TextInput
              editable={!isPending}
              maxLength={100}
              placeholder="Brief summary of your issue"
              placeholderTextColor={colors.text.muted}
              style={styles.input}
              value={subject}
              onChangeText={setSubject}
            />
          </View>
        </View>

        <View style={styles.formGroup}>
          <View style={styles.labelRow}>
            <Text style={styles.label}>Description</Text>
            <Text style={styles.charCount}>{description.length}/2000</Text>
          </View>
          <View style={[styles.inputContainer, styles.textAreaContainer]}>
            <TextInput
              multiline
              editable={!isPending}
              maxLength={2000}
              placeholder="Please provide details..."
              placeholderTextColor={colors.text.muted}
              style={styles.textArea}
              textAlignVertical="top"
              value={description}
              onChangeText={setDescription}
            />
          </View>
        </View>

        <TouchableOpacity
          disabled={isPending}
          style={[styles.submitButton, isPending && styles.submitButtonDisabled]}
          onPress={handleSubmit}
        >
          {isPending ? (
            <ActivityIndicator color="#FFF" />
          ) : (
            <Text style={styles.submitButtonText}>Submit Ticket</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg.void,
  },
  scrollContent: {
    padding: spacing.screenHorizontal,
    paddingTop: 24,
    paddingBottom: 40,
  },
  title: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 28,
    color: colors.text.primary,
    marginBottom: 8,
  },
  subtitle: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 16,
    color: colors.text.secondary,
    marginBottom: 24,
  },
  errorText: {
    fontFamily: fontFamily.inter.regular,
    color: colors.semantic.danger,
    marginBottom: 16,
    fontSize: 14,
  },
  formGroup: {
    marginBottom: 24,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  label: {
    color: colors.text.primary,
    fontSize: 15,
    fontFamily: fontFamily.inter.bold,
  },
  charCount: {
    color: colors.text.muted,
    fontSize: 12,
    fontFamily: fontFamily.inter.regular,
  },
  categoryContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  categoryChip: {
    backgroundColor: colors.bg.surface,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
  },
  categoryChipSelected: {
    backgroundColor: 'rgba(139, 60, 247, 0.15)',
    borderColor: colors.purple.neon,
  },
  categoryChipText: {
    color: colors.text.secondary,
    fontSize: 14,
    fontFamily: fontFamily.inter.semiBold,
  },
  categoryChipTextSelected: {
    color: colors.purple[300],
  },
  inputContainer: {
    backgroundColor: colors.bg.surface,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    borderRadius: radius.lg,
  },
  input: {
    color: colors.text.primary,
    fontFamily: fontFamily.inter.regular,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
  },
  textAreaContainer: {
    height: 180,
  },
  textArea: {
    color: colors.text.primary,
    fontFamily: fontFamily.inter.regular,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    flex: 1,
  },
  submitButton: {
    backgroundColor: colors.purple.neon,
    paddingVertical: 16,
    borderRadius: radius.lg,
    alignItems: 'center',
    marginTop: 12,
    shadowColor: colors.purple.neon,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  submitButtonDisabled: {
    backgroundColor: colors.bg.surface,
    borderColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    shadowOpacity: 0,
    elevation: 0,
  },
  submitButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontFamily: fontFamily.inter.bold,
    letterSpacing: 0.5,
  },
});
