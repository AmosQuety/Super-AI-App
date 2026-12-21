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
import { PASSWORD_HINT, signUpSchema, type SignUpFormData } from '../../libs/validation-schemas';

export default function SignUpScreen() {
  const { showSuccess, showError } = useToast();
  const { signUp } = useAuth();
  useScreenCaptureBlock('sign-up');
  const form = useZodForm(signUpSchema);

  const onSubmit = async (data: SignUpFormData) => {
    try {
      await signUp(data);
      showSuccess('Welcome!', 'Your account has been created successfully.');
      router.replace('/(tabs)');
      // As on the web, offer Face ID straight away; the screen has Skip for now.
      router.push('/features/account/face-id?welcome=1');
    } catch (error: any) {
      showError('Sign up failed', error.message || 'Please try again.');
    }
  };

  return (
    <AuthScreen
      title="Create Account"
      subtitle="Join us and start your AI journey today!"
      switchTo={{ question: 'Already have an account?', label: 'Sign In', href: '/auth/sign-in' }}>
      <Form>
        <View className="mb-2">
          <Text className="mb-2 text-sm font-medium text-ink-muted">Full Name</Text>
          <FormField
            control={form.control}
            name="name"
            placeholder="Enter your full name"
            autoCapitalize="words"
          />
        </View>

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

        <View className="mb-4">
          <Text className="mb-2 text-sm font-medium text-ink-muted">Password</Text>
          <PasswordInput control={form.control} name="password" placeholder="Create a password" />
          <Text className="text-xs text-ink-subtle">{PASSWORD_HINT}</Text>
        </View>

        <Button
          title="Sign Up"
          onPress={form.handleSubmit(onSubmit)}
          disabled={!form.formState.isValid || form.formState.isSubmitting}
          loading={form.formState.isSubmitting}
        />
      </Form>
    </AuthScreen>
  );
}
