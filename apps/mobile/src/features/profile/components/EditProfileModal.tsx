/* eslint-disable react-hooks/set-state-in-effect */
/**
 * src/features/profile/components/EditProfileModal.tsx
 *
 * Production Profile Editing Modal.
 * Allows updating username, display name, bio, and avatar archetype (male/female).
 * Strictly restricts mutations to legitimate user-owned fields.
 */
import React, { useState, useEffect, useRef } from 'react';
import {
  Modal,
  StyleSheet,
  View,
  Text,
  TextInput,
  Pressable,
  ActivityIndicator,
  Alert,
  ScrollView,
  Image,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { X, Check, Sparkles, AlertCircle } from 'lucide-react-native';
import { colors, fontFamily, useTheme } from '@theme';
import { useProfileQueries } from '@/hooks/useProfileQueries';
import { AvatarAssets, useAvatarStore } from '@/store/avatar.store';
import { useProgressionStore } from '@/store/progression.store';
import { useAuthStore } from '@/store/auth.store';
import { useProfileIdentityStore } from '@/store/profileIdentity.store';
import { useTranslation } from 'react-i18next';
import { validateUserContent } from '@/utils/moderation';

interface EditProfileModalProps {
  visible: boolean;
  onClose: () => void;
}

export function EditProfileModal({ visible, onClose }: EditProfileModalProps) {
  const { t } = useTranslation();
  const { isLight } = useTheme();
  const { profileData, updateProfile, isUpdating } = useProfileQueries();
  const { currentLevel } = useProgressionStore();
  const currentUser = useAuthStore((s) => s.user);
  const cachedIdentity = useProfileIdentityStore((s) =>
    currentUser?.id && s.identity?.userId === currentUser.id ? s.identity : null,
  );

  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [selectedGender, setSelectedGender] = useState<'male' | 'female'>('male');
  const [validationError, setValidationError] = useState<string | null>(null);
  const hasEditedRef = useRef(false);

  // Initialize form when modal is opened or authoritative profile loads before user edits
  useEffect(() => {
    if (!visible) {
      hasEditedRef.current = false;
      return;
    }

    if (hasEditedRef.current) return;

    const metaUsername =
      typeof currentUser?.user_metadata?.['username'] === 'string'
        ? currentUser.user_metadata['username']
        : '';
    const initialUsername =
      profileData?.profile?.username || cachedIdentity?.username || metaUsername || '';
    const initialDisplayName =
      profileData?.profile?.display_name ?? cachedIdentity?.displayName ?? '';
    const initialBio = profileData?.profile?.bio ?? cachedIdentity?.bio ?? '';
    const initialGender = profileData?.avatar?.baseModel === 'female' ? 'female' : 'male';

    setUsername(initialUsername);
    setDisplayName(initialDisplayName);
    setBio(initialBio);
    setSelectedGender(initialGender);
    setValidationError(null);
  }, [
    visible,
    profileData?.profile?.username,
    profileData?.profile?.display_name,
    profileData?.profile?.bio,
    profileData?.avatar?.baseModel,
    cachedIdentity?.username,
    cachedIdentity?.displayName,
    cachedIdentity?.bio,
    currentUser?.user_metadata,
  ]);

  // Client-side validation
  const validate = (): boolean => {
    const trimmedUser = username.trim();
    if (!trimmedUser) {
      setValidationError('Username is required.');
      return false;
    }
    if (trimmedUser.length < 3) {
      setValidationError('Username must be at least 3 characters.');
      return false;
    }
    if (trimmedUser.length > 20) {
      setValidationError('Username cannot exceed 20 characters.');
      return false;
    }
    if (!/^[a-zA-Z0-9_]+$/.test(trimmedUser)) {
      setValidationError('Username may only contain letters, numbers, and underscores.');
      return false;
    }
    const userMod = validateUserContent(trimmedUser);
    if (!userMod.isValid) {
      setValidationError('Username contains inappropriate language.');
      return false;
    }
    if (displayName.length > 50) {
      setValidationError('Display Name cannot exceed 50 characters.');
      return false;
    }
    if (displayName.trim()) {
      const nameMod = validateUserContent(displayName);
      if (!nameMod.isValid) {
        setValidationError('Display Name contains inappropriate language.');
        return false;
      }
    }
    if (bio.length > 160) {
      setValidationError('Bio cannot exceed 160 characters.');
      return false;
    }
    if (bio.trim()) {
      const bioMod = validateUserContent(bio);
      if (!bioMod.isValid) {
        setValidationError(bioMod.error || 'Bio contains inappropriate language.');
        return false;
      }
    }

    setValidationError(null);
    return true;
  };

  const handleSave = async () => {
    if (!validate()) return;

    try {
      await updateProfile({
        profileUpdates: {
          username: username.trim(),
          display_name: displayName.trim() || null,
          bio: bio.trim() || null,
        },
        baseModel: selectedGender === 'female' ? 'female' : 'default_male',
      });

      useAvatarStore.getState().setGender(selectedGender);
      Alert.alert('Success', 'Profile updated successfully.');
      onClose();
    } catch (err: any) {
      const errMsg = err?.message || '';
      if (errMsg.includes('duplicate') || errMsg.includes('unique') || err?.code === '23505') {
        setValidationError('This username is already taken. Please choose another.');
      } else {
        Alert.alert('Error', errMsg || 'Failed to update profile. Please try again.');
      }
    }
  };

  const avatarUrl = useAvatarStore((s) => s.avatarUrl);
  const stageLevel = [100, 75, 50, 25, 10, 1].find((t) => currentLevel >= t) || 1;
  const validStage = [1, 10, 25, 50, 75, 100].includes(stageLevel) ? stageLevel : 1;
  const previewImage = avatarUrl
    ? { uri: avatarUrl }
    : (AvatarAssets as any)[selectedGender][validStage];

  return (
    <Modal transparent animationType="slide" visible={visible} onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.modalOverlay}
      >
        <View style={[styles.modalContent, isLight && styles.modalContentLight]}>
          {/* Header */}
          <View style={[styles.header, isLight && { borderBottomColor: '#E2E6EF' }]}>
            <View style={styles.headerLeft}>
              <Sparkles color="#A855F7" size={20} />
              <Text style={[styles.headerTitle, isLight && { color: '#172033' }]}>
                {t('profile.editProfile', 'EDIT PROFILE').toUpperCase()}
              </Text>
            </View>
            <Pressable hitSlop={12} style={styles.closeBtn} onPress={onClose}>
              <X color={colors.text.muted} size={20} />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} style={styles.formScroll}>
            {/* Avatar Archetype Selection */}
            <View style={styles.avatarSection}>
              <Text style={[styles.sectionLabel, isLight && { color: '#536174' }]}>
                {t('profile.archetypeLabel', 'AVATAR ARCHETYPE').toUpperCase()}
              </Text>
              <View style={styles.avatarPreviewRow}>
                <View style={styles.avatarCircle}>
                  <Image resizeMode="cover" source={previewImage} style={styles.previewImg} />
                </View>
                <View style={styles.genderToggle}>
                  <Pressable
                    style={[
                      styles.genderOption,
                      selectedGender === 'male' && styles.genderOptionActive,
                    ]}
                    onPress={() => {
                      hasEditedRef.current = true;
                      setSelectedGender('male');
                    }}
                  >
                    <Text
                      style={[
                        styles.genderText,
                        selectedGender === 'male' && styles.genderTextActive,
                      ]}
                    >
                      {t('profile.male', 'MALE').toUpperCase()}
                    </Text>
                  </Pressable>
                  <Pressable
                    style={[
                      styles.genderOption,
                      selectedGender === 'female' && styles.genderOptionActive,
                    ]}
                    onPress={() => {
                      hasEditedRef.current = true;
                      setSelectedGender('female');
                    }}
                  >
                    <Text
                      style={[
                        styles.genderText,
                        selectedGender === 'female' && styles.genderTextActive,
                      ]}
                    >
                      {t('profile.female', 'FEMALE').toUpperCase()}
                    </Text>
                  </Pressable>
                </View>
              </View>
              <Text style={styles.subtext}>
                Evolution Stage {stageLevel} (Based on Level {currentLevel})
              </Text>
            </View>

            {/* Validation Error Banner */}
            {validationError && (
              <View style={styles.errorBanner}>
                <AlertCircle color="#F87171" size={16} />
                <Text style={styles.errorText}>{validationError}</Text>
              </View>
            )}

            {/* Input: Username */}
            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, isLight && { color: '#536174' }]}>
                {t('profile.usernameLabel', 'USERNAME').toUpperCase()}{' '}
                <Text style={styles.requiredStar}>*</Text>
              </Text>
              <View style={[styles.inputWrapper, isLight && styles.inputBoxLight]}>
                <Text style={styles.atSymbol}>@</Text>
                <TextInput
                  autoCapitalize="none"
                  autoCorrect={false}
                  maxLength={20}
                  placeholder="leveler_name"
                  placeholderTextColor="rgba(255,255,255,0.3)"
                  style={[styles.textInputWithPrefix, isLight && { color: '#172033' }]}
                  value={username}
                  onChangeText={(val) => {
                    hasEditedRef.current = true;
                    setUsername(val);
                    if (validationError) setValidationError(null);
                  }}
                />
              </View>
              <Text style={[styles.charCount, isLight && { color: '#78869A' }]}>
                {username.length} / 20
              </Text>
            </View>

            {/* Input: Display Name */}
            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, isLight && { color: '#536174' }]}>
                {t('profile.displayNameLabel', 'DISPLAY NAME').toUpperCase()}
              </Text>
              <TextInput
                maxLength={50}
                placeholder="Leveler Title or Real Name"
                placeholderTextColor="rgba(255,255,255,0.3)"
                style={[
                  styles.textInput,
                  isLight && styles.inputBoxLight,
                  isLight && { color: '#172033' },
                ]}
                value={displayName}
                onChangeText={(val) => {
                  hasEditedRef.current = true;
                  setDisplayName(val);
                  if (validationError) setValidationError(null);
                }}
              />
              <Text style={styles.charCount}>{displayName.length} / 50</Text>
            </View>

            {/* Input: Bio */}
            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, isLight && { color: '#536174' }]}>
                {t('profile.bioLabel', 'BIO / STATUS').toUpperCase()}
              </Text>
              <TextInput
                multiline
                maxLength={160}
                numberOfLines={3}
                placeholder="Leveler climbing the ranks..."
                placeholderTextColor="rgba(255,255,255,0.3)"
                style={[
                  styles.textInput,
                  styles.textArea,
                  isLight && styles.inputBoxLight,
                  isLight && { color: '#172033' },
                ]}
                value={bio}
                onChangeText={(val) => {
                  hasEditedRef.current = true;
                  setBio(val);
                  if (validationError) setValidationError(null);
                }}
              />
              <Text style={styles.charCount}>{bio.length} / 160</Text>
            </View>
          </ScrollView>

          {/* Action Buttons */}
          <View style={[styles.footer, isLight && { borderTopColor: '#E2E6EF' }]}>
            <Pressable
              disabled={isUpdating}
              style={[styles.cancelBtn, isLight && { backgroundColor: '#F1F5F9' }]}
              onPress={onClose}
            >
              <Text style={[styles.cancelBtnText, isLight && { color: '#536174' }]}>
                {t('common.cancel', 'Cancel')}
              </Text>
            </Pressable>
            <Pressable
              disabled={isUpdating}
              style={[styles.saveBtn, isUpdating && styles.saveBtnDisabled]}
              onPress={handleSave}
            >
              {isUpdating ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <>
                  <Check color="#FFFFFF" size={18} />
                  <Text style={styles.saveBtnText}>{t('profile.saveChanges', 'Save Changes')}</Text>
                </>
              )}
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(3, 2, 9, 0.85)',
    justifyContent: 'flex-end',
  },

  modalContentLight: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E6EF',
  },
  inputBoxLight: {
    backgroundColor: '#F6F7FB',
    borderColor: '#E2E6EF',
  },
  modalContent: {
    backgroundColor: '#0F0B1E',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.25)',
    maxHeight: '90%',
    paddingBottom: 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 18,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 20,
    color: '#FFFFFF',
    letterSpacing: 1.5,
  },
  closeBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  formScroll: {
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  avatarSection: {
    marginBottom: 20,
    alignItems: 'center',
  },
  sectionLabel: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.5)',
    letterSpacing: 1.2,
    marginBottom: 12,
    alignSelf: 'flex-start',
  },
  avatarPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
    marginBottom: 8,
  },
  avatarCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 2,
    borderColor: '#9333EA',
    overflow: 'hidden',
    backgroundColor: 'rgba(147, 51, 234, 0.15)',
  },
  previewImg: {
    width: '100%',
    height: '100%',
  },
  genderToggle: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 12,
    padding: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  genderOption: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  genderOptionActive: {
    backgroundColor: '#9333EA',
  },
  genderText: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.5)',
    letterSpacing: 1,
  },
  genderTextActive: {
    color: '#FFFFFF',
  },
  subtext: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 11,
    color: '#A78BFA',
    marginTop: 4,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(248, 113, 113, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(248, 113, 113, 0.3)',
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
  },
  errorText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 12,
    color: '#F87171',
    flex: 1,
  },
  inputGroup: {
    marginBottom: 18,
  },
  inputLabel: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.6)',
    letterSpacing: 1,
    marginBottom: 6,
  },
  requiredStar: {
    color: '#F87171',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  atSymbol: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 14,
    color: '#A855F7',
    marginRight: 4,
  },
  textInputWithPrefix: {
    flex: 1,
    fontFamily: fontFamily.inter.regular,
    fontSize: 14,
    color: '#FFFFFF',
    paddingVertical: 12,
  },
  textInput: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: fontFamily.inter.regular,
    fontSize: 14,
    color: '#FFFFFF',
  },
  textArea: {
    height: 70,
    textAlignVertical: 'top',
  },
  charCount: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 10,
    color: 'rgba(255, 255, 255, 0.3)',
    textAlign: 'right',
    marginTop: 4,
  },
  footer: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.7)',
  },
  saveBtn: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: '#9333EA',
  },
  saveBtnDisabled: {
    opacity: 0.6,
  },
  saveBtnText: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 14,
    color: '#FFFFFF',
  },
});
