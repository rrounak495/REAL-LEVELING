import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Plus, MessageSquare } from 'lucide-react-native';
import { useMyTickets } from '../hooks/useSupport';
import { colors, fontFamily, spacing, radius } from '@/theme';

export function MyTicketsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { data: tickets, isLoading, error, refetch, isRefetching } = useMyTickets();

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'open':
      case 'pending':
        return colors.purple.neon;
      case 'closed':
      case 'resolved':
        return colors.semantic.success;
      default:
        return colors.text.muted;
    }
  };

  const renderTicket = ({ item }: { item: any }) => {
    const statusColor = getStatusColor(item.status);
    const date = new Date(item.updated_at);

    const timeAgo = Math.floor((new Date().getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
    const timeString = timeAgo === 0 ? 'Today' : timeAgo === 1 ? 'Yesterday' : `${timeAgo}d ago`;

    return (
      <TouchableOpacity
        style={styles.ticketCard}
        onPress={() => router.push(`/(app)/profile/support/tickets/${item.id}`)}
      >
        <View style={styles.ticketHeader}>
          <Text numberOfLines={1} style={styles.ticketSubject}>
            {item.subject}
          </Text>
          <View style={[styles.statusBadge, { backgroundColor: `${statusColor}20` }]}>
            <Text style={[styles.statusText, { color: statusColor }]}>
              {item.status.toUpperCase()}
            </Text>
          </View>
        </View>
        <Text style={styles.ticketCategory}>{item.category}</Text>
        <Text style={styles.ticketDate}>Last updated: {timeString}</Text>
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.container, { paddingBottom: insets.bottom }]}>
      {isLoading ? (
        <View style={styles.centerContent}>
          <ActivityIndicator color={colors.purple.neon} size="large" />
        </View>
      ) : error ? (
        <View style={styles.centerContent}>
          <Text style={styles.errorText}>Failed to load tickets.</Text>
          <TouchableOpacity style={{ marginTop: 12 }} onPress={() => refetch()}>
            <Text style={{ color: colors.purple.neon, fontFamily: fontFamily.inter.semiBold }}>
              Retry
            </Text>
          </TouchableOpacity>
        </View>
      ) : tickets?.length === 0 ? (
        <View style={styles.centerContent}>
          <MessageSquare color={colors.text.muted} size={48} style={{ marginBottom: 16 }} />
          <Text style={styles.emptyTitle}>No tickets yet</Text>
          <Text style={styles.emptySubtitle}>You haven't created any support tickets.</Text>
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => router.push('/(app)/profile/support/tickets/create')}
          >
            <Text style={styles.primaryButtonText}>Create Support Ticket</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          contentContainerStyle={styles.listContent}
          data={tickets}
          keyExtractor={(item) => item.id}
          refreshControl={
            <RefreshControl
              colors={[colors.purple.neon]}
              refreshing={isRefetching}
              tintColor={colors.purple.neon}
              onRefresh={refetch}
            />
          }
          renderItem={renderTicket}
        />
      )}

      {tickets && tickets.length > 0 && (
        <TouchableOpacity
          style={[styles.fab, { bottom: insets.bottom + 24 }]}
          onPress={() => router.push('/(app)/profile/support/tickets/create')}
        >
          <Plus color="#FFF" size={28} />
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg.void,
  },
  centerContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  listContent: {
    padding: spacing.screenHorizontal,
    paddingTop: 16,
    paddingBottom: 100, // space for FAB
  },
  ticketCard: {
    backgroundColor: colors.bg.surface,
    padding: 16,
    borderRadius: radius.xl,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  ticketHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  ticketSubject: {
    flex: 1,
    fontSize: 16,
    fontFamily: fontFamily.inter.bold,
    color: colors.text.primary,
    marginRight: 12,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  statusText: {
    fontSize: 11,
    fontFamily: fontFamily.inter.bold,
    letterSpacing: 0.5,
  },
  ticketCategory: {
    fontSize: 14,
    fontFamily: fontFamily.inter.regular,
    color: colors.text.secondary,
    marginBottom: 6,
  },
  ticketDate: {
    fontSize: 12,
    fontFamily: fontFamily.inter.regular,
    color: colors.text.muted,
  },
  errorText: {
    color: colors.semantic.danger,
    fontSize: 16,
    fontFamily: fontFamily.inter.regular,
  },
  emptyTitle: {
    fontSize: 22,
    fontFamily: fontFamily.rajdhani.bold,
    color: colors.text.primary,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 15,
    fontFamily: fontFamily.inter.regular,
    color: colors.text.secondary,
    marginBottom: 32,
    textAlign: 'center',
  },
  primaryButton: {
    backgroundColor: colors.purple.neon,
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: radius.lg,
  },
  primaryButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontFamily: fontFamily.inter.bold,
  },
  fab: {
    position: 'absolute',
    right: 24,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.purple.neon,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: colors.purple.neon,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
});
