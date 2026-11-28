import { Link, router } from 'expo-router';
import { Eye, EyeOff } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GradientFill } from '../../components/brand/gradient-fill';
import { Logo } from '../../components/brand/logo';
import { Button } from '../../components/ui/button';
import { Card } from '../../components/ui/card';
import { Form, FormField } from '../../components/ui/form';
import { useToast } from '../../components/ui/toast';
import { useAppTheme } from '../../hooks/use-app-theme';
import { useAuth } from '../../hooks/use-auth';
import { useZodForm } from '../../hooks/use-form';
import { useScreenCaptureBlock } from '../../hooks/use-screen-capture-block';
import { signInSchema, type SignInFormData } from '../../libs/validation-schemas';

export default function SignInScreen() {
  const { showSuccess, showError } = useToast();
  const { signIn } = useAuth();
  const { palette, gradients } = useAppTheme();
  const insets = useSafeAreaInsets();
  useScreenCaptureBlock('sign-in');
  const [showPassword, setShowPassword] = useState(false);
  const form = useZodForm(signInSchema, {});

  const onSubmit = async (data: SignInFormData) => {
    try {
      await signIn(data);
      showSuccess('Welcome back!', 'You have successfully signed in.');
      router.replace('/(tabs)');
    } catch (error: any) {
      showError('Sign in failed', error.message || 'Please check your credentials.');
    }
  };

  const PasswordIcon = showPassword ? EyeOff : Eye;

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
            Welcome Back
          </Text>
          <Text className="mt-2 text-base text-ink-muted">Sign in to your account</Text>
        </View>

        <Card className="rounded-3xl bg-surface/80">
          <Form>
            <View className="mb-2">
              <Text className="mb-2 text-sm font-medium text-ink-muted">Email Address</Text>
              <FormField
                control={form.control}
                name="email"
                placeholder="Enter your email"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
              />
            </View>

            <View className="mb-2">
              <Text className="mb-2 text-sm font-medium text-ink-muted">Password</Text>
              <View className="relative">
                <FormField
                  control={form.control}
                  name="password"
                  placeholder="Enter your password"
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="current-password"
                />
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-1 top-0 h-12 w-12 items-center justify-center"
                  onPress={() => setShowPassword(!showPassword)}>
                  <PasswordIcon size={20} color={palette.inkSubtle} />
                </TouchableOpacity>
              </View>
            </View>

            <Button
              title="Sign In"
              onPress={form.handleSubmit(onSubmit)}
              disabled={!form.formState.isValid || form.formState.isSubmitting}
              loading={form.formState.isSubmitting}
            />
          </Form>
        </Card>

        <View className="mt-6 flex-row items-center justify-center">
          <Text className="text-ink-muted">Don&apos;t have an account?</Text>
          <Link href="/auth/sign-up" asChild>
            <TouchableOpacity className="min-h-[44px] justify-center px-2">
              <Text className="font-semibold text-accent underline">Sign Up</Text>
            </TouchableOpacity>
          </Link>
        </View>
      </ScrollView>
    </View>
  );
}
