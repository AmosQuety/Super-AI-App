import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { AuthScreen } from '../../components/auth/auth-screen';
import { PasswordInput } from '../../components/auth/password-input';
import { Button } from '../../components/ui/button';
import { Form, FormField } from '../../components/ui/form';
import { useToast } from '../../components/ui/toast';
import { useAuth } from '../../hooks/use-auth';
import { useZodForm } from '../../hooks/use-form';
import { useScreenCaptureBlock } from '../../hooks/use-screen-capture-block';
import { signInSchema, type SignInFormData } from '../../libs/validation-schemas';

export default function SignInScreen() {
  const { showSuccess, showError } = useToast();
  const { signIn } = useAuth();
  useScreenCaptureBlock('sign-in');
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

  return (
    <AuthScreen
      title="Welcome Back"
      subtitle="Sign in to your account"
      switchTo={{
        question: "Don't have an account?",
        label: 'Sign Up',
        href: '/auth/sign-up',
      }}>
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
          <PasswordInput
            control={form.control}
            name="password"
            placeholder="Enter your password"
            autoComplete="current-password"
          />
        </View>

        <Button
          title="Sign In"
          onPress={form.handleSubmit(onSubmit)}
          disabled={!form.formState.isValid || form.formState.isSubmitting}
          loading={form.formState.isSubmitting}
        />
      </Form>
    </AuthScreen>
  );
}
