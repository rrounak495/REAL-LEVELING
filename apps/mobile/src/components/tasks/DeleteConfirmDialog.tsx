/**
 * DeleteConfirmDialog.tsx — Premium Delete Confirmation
 *
 * Sprint 3: Custom Task System
 * Modal confirmation dialog before deleting a task.
 * Matches the existing Real Leveling design system.
 */
import React, { memo } from 'react';
import { View, Text, Modal, Pressable, StyleSheet } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { Button } from '@/components/ui/Button';
import { colors, fontFamily, radius, spacing, useTheme } from '@theme';

interface DeleteConfirmDialogProps {
  visible: boolean;
  taskTitle: string;
  isDeleting?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export const DeleteConfirmDialog = memo(function DeleteConfirmDialog({
  visible,
  taskTitle,
  isDeleting = false,
  onCancel,
  onConfirm,
}: DeleteConfirmDialogProps) {
  const { isLight } = useTheme();
  if (!visible) return null;

  return (
    <Modal
      statusBarTranslucent
      transparent
      animationType="fade"
      visible={visible}
      onRequestClose={() => {
        if (!isDeleting) onCancel();
      }}
    >
      <Animated.View entering={FadeIn.duration(180)} style={styles.overlay}>
        <Pressable disabled={isDeleting} style={styles.backdrop} onPress={onCancel} />
        <Animated.View
          entering={FadeInDown.springify().damping(20).stiffness(150)}
          style={[styles.dialog, isLight && { backgroundColor: '#FFFFFF', borderColor: '#FECACA' }]}
        >
          <View style={styles.iconContainer}>
            <Text style={styles.icon}>⚠️</Text>
          </View>
          <Text style={[styles.title, isLight && { color: '#172033' }]}>Delete Task</Text>
          <Text style={[styles.message, isLight && { color: '#536174' }]}>
            Are you sure you want to delete{' '}
            <Text style={[styles.taskName, isLight && { color: '#172033' }]}>"{taskTitle}"</Text>?
            This action cannot be undone.
          </Text>
          <View style={styles.actions}>
            <Button
              disabled={isDeleting}
              size="md"
              style={styles.cancelBtn}
              variant="secondary"
              onPress={onCancel}
            >
              Cancel
            </Button>
            <Button
              disabled={isDeleting}
              isLoading={isDeleting}
              size="md"
              style={styles.deleteBtn}
              variant="danger"
              onPress={onConfirm}
            >
              Delete
            </Button>
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
});

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.screenHorizontal,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(3, 3, 10, 0.85)',
  },
  dialog: {
    width: '100%',
    backgroundColor: colors.bg.surface,
    borderRadius: radius.xl,
    padding: spacing.sectionGap,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.2)',
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  icon: {
    fontSize: 24,
  },
  title: {
    fontFamily: fontFamily.exo2.bold,
    fontSize: 20,
    color: colors.text.primary,
    marginBottom: 12,
  },
  message: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 14,
    color: colors.text.secondary,
    lineHeight: 22,
    marginBottom: 24,
  },
  taskName: {
    fontFamily: fontFamily.inter.semiBold,
    color: colors.text.primary,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  cancelBtn: {
    flex: 1,
  },
  deleteBtn: {
    flex: 1,
  },
});
