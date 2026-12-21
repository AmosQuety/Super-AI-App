// app/features/playground/index.tsx
// The Face Playground's tools, as on the web: Magic Mirror, Twin-O-Meter and Crowd Scanner.
import { Ionicons } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { PageHeading } from '../../../components/ui/page-heading';
import { useAppTheme } from '../../../hooks/use-app-theme';

type IconName = keyof typeof Ionicons.glyphMap;

const TOOLS: { title: string; subtitle: string; summary: string; icon: IconName; route: Href }[] = [
  {
    title: 'Magic Mirror',
    subtitle: 'Age and mood',
    summary: 'Take a selfie and the AI guesses your age, gender and mood.',
    icon: 'sparkles-outline',
    route: '/features/playground/mirror',
  },
  {
    title: 'Twin-O-Meter',
    subtitle: 'Compare two faces',
    summary: 'Pick two photos and see how alike the faces are.',
    icon: 'people-outline',
    route: '/features/playground/twins',
  },
  {
    title: 'Crowd Scanner',
    subtitle: 'Find a face in a group',
    summary: 'Pick a face and a group photo, and the AI marks where that person is.',
    icon: 'scan-outline',
    route: '/features/playground/crowd',
  },
  {
    title: 'Characters',
    subtitle: 'Teach it faces',
    summary: 'Add people to a workspace, then test whether the AI recognises them.',
    icon: 'id-card-outline',
    route: '/features/playground/characters',
  },
];

export default function PlaygroundScreen() {
  const { palette, gradients } = useAppTheme();
  return (
    <ScrollView className="flex-1 bg-page" contentContainerClassName="p-4 pb-10">
      <PageHeading
        title="Face Playground"
        subtitle="Try the face AI on your own photos."
        colors={gradients.brandText}
      />
      <View className="mt-5 gap-3">
        {TOOLS.map((tool) => (
          <TouchableOpacity
            key={tool.title}
            testID={`playground-${tool.title.toLowerCase().replace(/[^a-z]+/g, '-')}`}
            onPress={() => router.push(tool.route)}
            accessibilityRole="button"
            accessibilityLabel={`${tool.title}: ${tool.summary}`}
            activeOpacity={0.7}
            className="flex-row items-center rounded-2xl border border-edge bg-surface p-4">
            <View className="mr-4 h-12 w-12 items-center justify-center rounded-xl bg-action/15">
              <Ionicons name={tool.icon} size={24} color={palette.accent} />
            </View>
            <View className="flex-1">
              <Text className="text-base font-bold text-ink">{tool.title}</Text>
              <Text className="text-xs font-semibold text-ink-subtle">{tool.subtitle}</Text>
              <Text className="mt-1 text-sm text-ink-muted">{tool.summary}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={palette.inkSubtle} />
          </TouchableOpacity>
        ))}
      </View>
      <Text className="mt-5 px-1 text-xs text-ink-subtle">
        Photos are sent to the face service only to answer, and only use photos of people who agree.
      </Text>
    </ScrollView>
  );
}
