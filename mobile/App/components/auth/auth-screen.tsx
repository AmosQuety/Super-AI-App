import { Link, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '../../hooks/use-app-theme';
import { GradientFill } from '../brand/gradient-fill';
import { Logo } from '../brand/logo';
import { Card } from '../ui/card';

interface AuthScreenProps {
  title: string;
  subtitle: string;
  // The question and link under the card that lead to the other screen.
  switchTo: { question: string; label: string; href: Href };
  children: ReactNode;
}

// The layout shared by sign-in and sign-up: logo, heading, form card and the switch link.
export function AuthScreen({ title, subtitle, switchTo, children }: AuthScreenProps) {
  const { gradients } = useAppTheme();
  const insets = useSafeAreaInsets();

  return (
    <View className="flex-1 bg-page">
      <GradientFill colors={gradients.authBackground} direction="diagonal" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: 'center',
          paddingHorizontal: 24,
          paddingTop: insets.top + 24,
          paddingBottom: insets.bottom + 24,
        }}>
        <View className="items-center pb-8">
          <Logo size={72} />
          <Text accessibilityRole="header" className="mt-5 text-3xl font-bold text-ink">
            {title}
          </Text>
          <Text className="mt-2 text-center text-base text-ink-muted">{subtitle}</Text>
        </View>

        <Card className="rounded-3xl bg-surface/80">{children}</Card>

        <View className="mt-6 flex-row items-center justify-center">
          <Text className="text-ink-muted">{switchTo.question}</Text>
          <Link href={switchTo.href} asChild>
            <TouchableOpacity className="min-h-[44px] justify-center px-2">
              <Text className="font-semibold text-accent underline">{switchTo.label}</Text>
            </TouchableOpacity>
          </Link>
        </View>
      </ScrollView>
    </View>
  );
}
