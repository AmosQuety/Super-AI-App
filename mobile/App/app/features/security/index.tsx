// app/features/security/index.tsx
// The security center: the signed-in account's own security events, read-only, as on the web's
// Security page. Newest first; the server keeps them for 30 days.
import { useQuery } from '@apollo/client/react';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, AppState, FlatList, Text, TouchableOpacity, View } from 'react-native';
import { useAppTheme } from '../../../hooks/use-app-theme';
import {
  describeClient,
  detailSummary,
  eventLabel,
  eventSummary,
  eventTone,
  formatEventTime,
  securityStats,
  type EventTone,
  type SecurityEvent,
} from '../../../libs/security-events';
import { GET_MY_SECURITY_EVENTS } from '../../../services/graphql/operations';

const EVENTS_LIMIT = 50;
const POLL_INTERVAL_MS = 30_000;

type IconName = keyof typeof Ionicons.glyphMap;

// Written out in full: Tailwind only builds the classes it can read as whole words.
const TONE_STYLES: Record<EventTone, { icon: IconName; text: string; background: string }> = {
  good: { icon: 'checkmark-circle', text: 'text-success', background: 'bg-success/10' },
  warning: { icon: 'lock-closed', text: 'text-tint-amber', background: 'bg-tint-amber/10' },
  bad: { icon: 'alert-circle', text: 'text-danger', background: 'bg-danger/10' },
  neutral: { icon: 'information-circle', text: 'text-info', background: 'bg-info/10' },
};

function toneColor(tone: EventTone, palette: ReturnType<typeof useAppTheme>['palette']) {
  if (tone === 'good') return palette.success;
  if (tone === 'warning') return palette.amber;
  if (tone === 'bad') return palette.danger;
  return palette.info;
}

function EventRow({ item }: { item: SecurityEvent }) {
  const { palette } = useAppTheme();
  const tone = eventTone(item.event);
  const style = TONE_STYLES[tone];
  const detail = detailSummary(item.details);

  return (
    <View
      testID="security-event-row"
      accessible
      accessibilityLabel={eventSummary(item)}
      className="flex-row rounded-2xl border border-edge bg-surface p-4">
      <View className={`mr-3 h-10 w-10 items-center justify-center rounded-xl ${style.background}`}>
        <Ionicons name={style.icon} size={20} color={toneColor(tone, palette)} />
      </View>
      <View className="flex-1">
        <Text className={`text-base font-semibold ${tone === 'neutral' ? 'text-ink' : style.text}`}>
          {eventLabel(item.event)}
        </Text>
        <Text className="mt-1 text-sm text-ink-subtle">{formatEventTime(item.createdAt)}</Text>
        <Text className="mt-1 text-sm text-ink-muted">
          {describeClient(item.userAgent)}
          {item.ipAddress ? ` · ${item.ipAddress}` : ''}
        </Text>
        {detail ? <Text className="mt-1 text-sm text-ink-muted">{detail}</Text> : null}
      </View>
    </View>
  );
}

function StatsHeader({ events }: { events: SecurityEvent[] }) {
  const stats = securityStats(events);
  const items = [
    { label: 'Events', value: stats.total, className: 'text-ink' },
    { label: 'Sign-ins', value: stats.signIns, className: 'text-success' },
    { label: 'Needs a look', value: stats.needsAttention, className: 'text-danger' },
  ];

  return (
    <View className="mb-4">
      <Text className="mb-3 text-sm text-ink-muted">
        Sign-ins, failed attempts and account changes from the last 30 days.
      </Text>
      <View testID="security-stats" className="flex-row gap-3">
        {items.map((stat) => (
          <View
            key={stat.label}
            accessible
            accessibilityLabel={`${stat.label}: ${stat.value}`}
            className="flex-1 rounded-xl border border-edge bg-field p-3">
            <Text className={`text-2xl font-bold ${stat.className}`}>{stat.value}</Text>
            <Text className="text-sm text-ink-subtle">{stat.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

export default function SecurityScreen() {
  const { palette } = useAppTheme();
  const [refreshing, setRefreshing] = useState(false);
  const { data, loading, error, refetch, startPolling, stopPolling } = useQuery<{
    securityAuditLogs: SecurityEvent[];
  }>(GET_MY_SECURITY_EVENTS, {
    variables: { limit: EVENTS_LIMIT },
    fetchPolicy: 'cache-and-network',
    notifyOnNetworkStatusChange: false,
  });

  // Poll only while this screen is in front and the app is in the foreground, as on AI tasks.
  const hasBeenFocused = useRef(false);
  useFocusEffect(
    useCallback(() => {
      const refreshNow = () => {
        refetch().catch(() => undefined);
      };
      startPolling(POLL_INTERVAL_MS);
      if (hasBeenFocused.current) refreshNow();
      hasBeenFocused.current = true;

      const subscription = AppState.addEventListener('change', (state) => {
        if (state === 'active') {
          startPolling(POLL_INTERVAL_MS);
          refreshNow();
        } else {
          stopPolling();
        }
      });
      return () => {
        subscription.remove();
        stopPolling();
      };
    }, [refetch, startPolling, stopPolling])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refetch();
    } catch {
      // The error state below reports it.
    } finally {
      setRefreshing(false);
    }
  }, [refetch]);

  const events = data?.securityAuditLogs ?? [];

  if (loading && events.length === 0) {
    return (
      <View
        testID="security-loading"
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel="Loading your security activity"
        className="flex-1 items-center justify-center bg-page">
        <ActivityIndicator size="large" color={palette.accent} />
      </View>
    );
  }

  if (error && events.length === 0) {
    return (
      <View
        testID="security-error"
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        className="flex-1 items-center justify-center bg-page px-8">
        <Text className="mb-4 text-center text-base text-ink-muted">
          Could not load your security activity. Check your connection and try again.
        </Text>
        <TouchableOpacity
          onPress={onRefresh}
          accessibilityRole="button"
          accessibilityLabel="Retry loading your security activity"
          className="min-h-[44px] items-center justify-center rounded-2xl bg-action px-8">
          <Text className="font-semibold text-white">Try again</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <FlatList
      testID="security-list"
      className="flex-1 bg-page"
      data={events}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => <EventRow item={item} />}
      ItemSeparatorComponent={() => <View className="h-3" />}
      ListHeaderComponent={<StatsHeader events={events} />}
      contentContainerStyle={{ padding: 16, flexGrow: 1 }}
      refreshing={refreshing}
      onRefresh={onRefresh}
      ListEmptyComponent={
        <View testID="security-empty" className="flex-1 items-center justify-center py-20">
          <Ionicons name="shield-checkmark" size={40} color={palette.inkSubtle} />
          <Text className="mt-3 text-center text-lg font-semibold text-ink-muted">
            Nothing recorded yet
          </Text>
          <Text className="mt-2 text-center text-sm text-ink-muted">
            Sign-ins, wrong passwords and account changes will appear here.
          </Text>
        </View>
      }
    />
  );
}
