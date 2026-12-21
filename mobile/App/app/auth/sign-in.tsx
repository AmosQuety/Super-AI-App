import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { AuthScreen } from '../../components/auth/auth-screen';
import { VoiceSignIn } from '../../components/auth/voice-sign-in';
import { FaceCapture } from '../../components/face/face-capture';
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
  const { signIn, signInWithFace, signInWithVoice } = useAuth();
  const [mode, setMode] = useState<'password' | 'face' | 'voice'>('password');
  const [checking, setChecking] = useState(false);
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

  const onFaceCaptured = async (photoUri: string) => {
    setChecking(true);
    try {
      await signInWithFace(photoUri);
      showSuccess('Welcome back!', 'Signed in with Face ID.');
      router.replace('/(tabs)');
    } catch (error: any) {
      showError('Face ID did not sign you in', error.message || 'Try again or use your password.');
    } finally {
      setChecking(false);
    }
  };

  // Resolves false when the server refused, so the caller fetches a new code.
  const onVoiceRecorded = async (email: string, code: string, recordingUri: string) => {
    setChecking(true);
    try {
      await signInWithVoice(email, code, recordingUri);
      showSuccess('Welcome back!', 'Signed in with Voice ID.');
      router.replace('/(tabs)');
      return true;
    } catch (error: any) {
      showError('Voice ID did not sign you in', error.message || 'Try again or use your password.');
      return false;
    } finally {
      setChecking(false);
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
      {mode === 'face' ? (
        <FaceCapture
          instruction="Look straight at the camera in good light."
          captureLabel="Sign in"
          busy={checking}
          onCapture={onFaceCaptured}
          onCancel={() => setMode('password')}
        />
      ) : mode === 'voice' ? (
        <VoiceSignIn
          busy={checking}
          onRecorded={onVoiceRecorded}
          onCancel={() => setMode('password')}
        />
      ) : (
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
      )}
      {mode === 'password' ? (
        <View className="mt-3 flex-row gap-3">
          <Button
            testID="sign-in-face"
            title="Face ID"
            accessibilityLabel="Sign in with Face ID"
            variant="outline"
            className="flex-1"
            onPress={() => setMode('face')}
          />
          <Button
            testID="sign-in-voice"
            title="Voice ID"
            accessibilityLabel="Sign in with Voice ID"
            variant="outline"
            className="flex-1"
            onPress={() => setMode('voice')}
          />
        </View>
      ) : null}
    </AuthScreen>
  );
}
