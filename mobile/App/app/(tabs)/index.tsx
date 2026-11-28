// app/(tabs)/index.tsx
import { useQuery } from '@apollo/client/react';
import { router } from 'expo-router';
import { ChevronRight, ListChecks } from 'lucide-react-native';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Logo } from '../../components/brand/logo';
import { FeatureCard } from '../../components/home/feature-card';
import { FEATURES } from '../../components/home/features';
import { Greeting } from '../../components/home/greeting';
import { QuickStart } from '../../components/home/quick-start';
import { ThemeToggle } from '../../components/ui/theme-toggle';
import { useAppTheme } from '../../hooks/use-app-theme';
import { useAuth } from '../../hooks/use-auth';
import { RECENT_CHATS } from '../../services/graphql/operations';
import { formatDate } from '../../utils/formatters';

const RECENT_CHATS_LIMIT = 3;

interface RecentChat {
  id: string;
  title: string | null;
  updatedAt: string;
}

function mostRecent(chats: RecentChat[]): RecentChat[] {
  return [...chats]
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, RECENT_CHATS_LIMIT);
}

function RecentChatRow({ chat }: { chat: RecentChat }) {
  const { palette } = useAppTheme();
  const title = chat.title?.trim() || 'Untitled chat';
  return (
    <TouchableOpacity
      onPress={() => router.push(`/features/chats/${chat.id}`)}
      accessibilityRole="button"
      accessibilityLabel={`Open chat ${title}, updated ${formatDate(chat.updatedAt)}`}
      className="min-h-[44px] flex-row items-center justify-between rounded-2xl border border-edge bg-surface px-4 py-3">
      <View className="flex-1 pr-3">
        <Text numberOfLines={1} className="text-base font-semibold text-ink">
          {title}
        </Text>
        <Text className="text-sm text-ink-subtle">{formatDate(chat.updatedAt)}</Text>
      </View>
      <ChevronRight size={18} color={palette.inkSubtle} />
    </TouchableOpacity>
  );
}

interface RecentChatsSectionProps {
  chats: RecentChat[];
  loading: boolean;
  hasError: boolean;
  onRetry: () => void;
}

function RecentChatsSection({ chats, loading, hasError, onRetry }: RecentChatsSectionProps) {
  const { palette } = useAppTheme();

  if (hasError) {
    return (
      <View className="items-center rounded-2xl border border-danger/40 bg-danger/10 p-4">
        <Text className="mb-3 text-center text-danger">
          Could not load your chats. Pull to retry
        </Text>
        <TouchableOpacity
          onPress={onRetry}
          accessibilityRole="button"
          accessibilityLabel="Retry loading your chats"
          className="min-h-[44px] items-center justify-center rounded-lg bg-red-600 px-5">
          <Text className="font-semibold text-white">Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (loading && chats.length === 0) {
    return (
      <View
        className="min-h-[44px] items-center justify-center py-4"
        accessibilityLabel="Loading your chats">
        <ActivityIndicator color={palette.accent} />
      </View>
    );
  }

  if (chats.length === 0) {
    return <Text className="py-2 text-ink-muted">No conversations yet</Text>;
  }

  return (
    <View className="gap-3">
      {chats.map((chat) => (
        <RecentChatRow key={chat.id} chat={chat} />
      ))}
    </View>
  );
}

function TasksRow() {
  const { palette } = useAppTheme();

  return (
    <TouchableOpacity
      testID="home-tasks"
      onPress={() => router.push('/features/tasks')}
      accessibilityRole="button"
      accessibilityLabel="Open AI tasks"
      className="min-h-[52px] flex-row items-center justify-between rounded-2xl border border-edge bg-surface px-4 py-3">
      <View className="flex-row items-center">
        <ListChecks size={20} color={palette.accent} />
        <Text className="ml-3 text-base font-semibold text-ink">AI tasks</Text>
      </View>
      <ChevronRight size={18} color={palette.inkSubtle} />
    </TouchableOpacity>
  );
}

export default function HomeScreen() {
  const { user } = useAuth();
  const { palette } = useAppTheme();
  const insets = useSafeAreaInsets();

  const { data, loading, error, refetch } = useQuery<{ chats: RecentChat[] }>(RECENT_CHATS, {
    variables: { userId: user?.id ?? '' },
    skip: !user?.id,
    fetchPolicy: 'cache-and-network',
  });

  const firstName = user?.name?.trim().split(' ')[0];
  const retry = () => {
    refetch().catch(() => undefined);
  };

  return (
    <ScrollView
      className="flex-1 bg-page"
      contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: 32 }}
      refreshControl={
        <RefreshControl
          refreshing={false}
          onRefresh={retry}
          colors={[palette.accent]}
          progressBackgroundColor={palette.surface}
        />
      }>
      <View className="gap-5 px-5">
        <View className="flex-row items-center justify-between">
          <Logo size={44} />
          <ThemeToggle />
        </View>

        <Greeting firstName={firstName} />
        <QuickStart />

        <View className="gap-3">
          {FEATURES.map((feature) => (
            <FeatureCard key={feature.title} feature={feature} />
          ))}
        </View>

        <TasksRow />

        <View>
          <Text accessibilityRole="header" className="mb-3 text-xl font-bold text-ink">
            Recent chats
          </Text>
          <RecentChatsSection
            chats={mostRecent(data?.chats ?? [])}
            loading={loading}
            hasError={Boolean(error)}
            onRetry={retry}
          />
        </View>
      </View>
    </ScrollView>
  );
}
