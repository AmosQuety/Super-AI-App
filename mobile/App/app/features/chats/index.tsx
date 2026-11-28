// app/features/chats/index.tsx - PROFESSIONAL STYLED VERSION
import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Alert,
  ActivityIndicator,
  TextInput,
} from 'react-native';
import { useQuery, useMutation } from '@apollo/client/react';
import { gql } from '@apollo/client';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../../hooks/use-auth';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '../../../hooks/use-app-theme';
import { GradientFill } from '../../../components/brand/gradient-fill';

const GET_CHATS = gql`
  query GetChats($userId: ID!) {
    chats(userId: $userId) {
      id
      title
      createdAt
      updatedAt
    }
  }
`;

const DELETE_CHAT = gql`
  mutation DeleteChat($chatId: ID!) {
    deleteChat(chatId: $chatId)
  }
`;

type Chat = {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
};

const ChatListScreen: React.FC = () => {
  const { palette, gradients } = useAppTheme();
  const [refreshing, setRefreshing] = useState(false);
  const [deletingChats, setDeletingChats] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [filteredChats, setFilteredChats] = useState<Chat[]>([]);

  const { user, isLoading: authLoading } = useAuth();
  const insets = useSafeAreaInsets();

  const { data, loading, error, refetch, fetchMore } = useQuery<{ chats: Chat[] }>(GET_CHATS, {
    variables: { userId: user?.id || '' },
    fetchPolicy: 'cache-and-network',
    nextFetchPolicy: 'cache-first',
    errorPolicy: 'all',
    notifyOnNetworkStatusChange: true,
  });

  const chats: Chat[] = React.useMemo(() => data?.chats || [], [data]);

  useEffect(() => {
    if (searchQuery.trim() === '') {
      setFilteredChats(chats);
    } else {
      const filtered = chats.filter((chat) =>
        chat.title?.toLowerCase().includes(searchQuery.toLowerCase())
      );
      setFilteredChats(filtered);
    }
  }, [chats, searchQuery]);

  const [deleteChat] = useMutation(DELETE_CHAT, {
    onError: (error) => {
      console.error('Delete mutation error:', error);
      Alert.alert('Error', 'Failed to delete chat');
    },
  });

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refetch();
    } catch (err) {
      console.error('Refresh error:', err);
    } finally {
      setRefreshing(false);
    }
  }, [refetch]);

  const handleDeleteChat = async (chatId: string) => {
    Alert.alert('Delete Chat', 'Are you sure you want to delete this conversation?', [
      {
        text: 'Cancel',
        style: 'cancel',
      },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setDeletingChats((prev) => new Set(prev).add(chatId));
          try {
            await deleteChat({ variables: { chatId } });
            await refetch();
          } catch (error) {
            console.error('Delete error:', error);
          } finally {
            setDeletingChats((prev) => {
              const newSet = new Set(prev);
              newSet.delete(chatId);
              return newSet;
            });
          }
        },
      },
    ]);
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = Math.abs(now.getTime() - date.getTime());
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays <= 7) return `${diffDays}d ago`;

    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    });
  };

  const renderChatItem = ({ item }: { item: Chat }) => (
    <TouchableOpacity
      onPress={() => router.push(`/features/chats/${item.id}`)}
      onLongPress={() => handleDeleteChat(item.id)}
      disabled={deletingChats.has(item.id)}
      className="mx-4 mb-3 rounded-2xl border border-edge bg-surface p-4"
      activeOpacity={0.7}>
      <View className="mb-2 flex-row items-start justify-between">
        <View className="mr-3 flex-1">
          <Text className="text-base font-semibold text-ink" numberOfLines={1}>
            {item.title || 'New Conversation'}
          </Text>
        </View>
        <Text className="text-xs font-medium text-ink-subtle">{formatDate(item.createdAt)}</Text>
      </View>

      <View className="flex-row items-center">
        <Text className="flex-1 text-sm text-ink-subtle" numberOfLines={2}>
          Created {formatDate(item.createdAt)}
        </Text>
        {deletingChats.has(item.id) ? (
          <ActivityIndicator size="small" color={palette.accent} className="ml-2" />
        ) : (
          <Ionicons name="chevron-forward" size={16} color={palette.inkSubtle} />
        )}
      </View>
    </TouchableOpacity>
  );

  if (authLoading) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-page">
        <ActivityIndicator size="large" color={palette.accent} />
        <Text className="mt-4 font-medium text-ink-subtle">Loading...</Text>
      </SafeAreaView>
    );
  }

  if (!user) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-page px-6">
        <View className="items-center rounded-3xl bg-surface p-8">
          <View className="mb-6 rounded-full bg-accent/10 p-6">
            <Ionicons name="lock-closed-outline" size={48} color={palette.accent} />
          </View>
          <Text className="mb-2 text-center text-2xl font-bold text-ink">Sign In Required</Text>
          <Text className="mb-6 text-center text-base text-ink-subtle">
            Please sign in to view and manage your conversations
          </Text>
          <TouchableOpacity
            className="w-full rounded-2xl bg-action px-8 py-4"
            onPress={() => router.push('/auth/sign-in')}>
            <Text className="text-center text-base font-bold text-white">Sign In</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  if (loading && !refreshing && chats.length === 0) {
    return (
      <SafeAreaView className="flex-1 bg-page">
        <View className="border-b border-edge bg-surface px-6 py-6">
          <Text className="text-3xl font-bold text-ink">Chats</Text>
        </View>
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={palette.accent} />
          <Text className="mt-4 font-medium text-ink-subtle">Loading conversations...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error && chats.length === 0) {
    return (
      <SafeAreaView className="flex-1 bg-page">
        <View className="border-b border-edge bg-surface px-6 py-6">
          <Text className="text-3xl font-bold text-ink">Chats</Text>
        </View>
        <View className="flex-1 items-center justify-center px-6">
          <View className="items-center rounded-3xl bg-surface p-8">
            <View className="mb-4 rounded-full bg-danger/10 p-6">
              <Ionicons name="alert-circle-outline" size={48} color={palette.danger} />
            </View>
            <Text className="mb-2 text-center text-xl font-bold text-danger">Connection Error</Text>
            <Text className="mb-6 text-center text-sm text-ink-subtle">{error.message}</Text>
            <TouchableOpacity className="rounded-2xl bg-action px-8 py-3" onPress={onRefresh}>
              <Text className="font-semibold text-white">Try Again</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-page">
      {/* Header with Search */}
      <View className="border-b border-edge bg-surface px-6 py-4">
        <Text className="mb-4 text-3xl font-bold text-ink">Chats</Text>

        {/* Search Bar */}
        <View className="flex-row items-center rounded-2xl bg-raised px-4 py-3">
          <Ionicons name="search" size={20} color={palette.inkSubtle} />
          <TextInput
            className="ml-3 flex-1 text-base text-ink"
            placeholder="Search conversations..."
            placeholderTextColor={palette.inkSubtle}
            value={searchQuery}
            onChangeText={setSearchQuery}
            clearButtonMode="while-editing"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={20} color={palette.inkSubtle} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Chat List */}
      <FlatList
        data={filteredChats}
        renderItem={renderChatItem}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{
          paddingTop: 16,
          paddingBottom: 100,
          flexGrow: 1,
        }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[palette.accent]}
            tintColor={palette.accent}
          />
        }
        onEndReached={() => {
          if (filteredChats.length > 0 && !loading) {
            fetchMore({
              variables: { offset: chats.length },
            });
          }
        }}
        onEndReachedThreshold={0.5}
        ListEmptyComponent={
          loading ? null : (
            <View className="flex-1 items-center justify-center py-20">
              <View className="mb-6 rounded-full bg-surface p-8">
                <Ionicons
                  name={searchQuery ? 'search-outline' : 'chatbubbles-outline'}
                  size={64}
                  color={palette.inkSubtle}
                />
              </View>
              <Text className="mb-2 text-center text-xl font-bold text-ink-subtle">
                {searchQuery ? 'No Results' : 'No Conversations Yet'}
              </Text>
              <Text className="px-6 text-center text-base text-ink-subtle">
                {searchQuery
                  ? 'Try adjusting your search terms'
                  : 'Start a new conversation with AI'}
              </Text>
            </View>
          )
        }
        ListFooterComponent={
          loading && filteredChats.length > 0 ? (
            <ActivityIndicator size="small" color={palette.accent} className="py-4" />
          ) : null
        }
      />

      {/* Floating Action Button */}
      <TouchableOpacity
        className="absolute right-6 h-16 w-16 items-center justify-center overflow-hidden rounded-full"
        style={{ bottom: (insets.bottom || 12) + 24 }}
        onPress={() => router.push('/features/chats/new')}
        testID="chats-new"
        accessibilityRole="button"
        accessibilityLabel="New chat"
        activeOpacity={0.8}>
        <GradientFill colors={gradients.action} direction="diagonal" />
        <Ionicons name="add" size={28} color="white" />
      </TouchableOpacity>
    </SafeAreaView>
  );
};

export default ChatListScreen;
