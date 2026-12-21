import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { AuthScreen } from '../../components/auth/auth-screen';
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
  const { signIn, signInWithFace } = useAuth();
  const [faceMode, setFaceMode] = useState(false);
  const [checkingFace, setCheckingFace] = useState(false);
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
    setCheckingFace(true);
    try {
      await signInWithFace(photoUri);
      showSuccess('Welcome back!', 'Signed in with Face ID.');
      router.replace('/(tabs)');
    } catch (error: any) {
      showError('Face ID did not sign you in', error.message || 'Try again or use your password.');
    } finally {
      setCheckingFace(false);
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
      {faceMode ? (
        <FaceCapture
          instruction="Look straight at the camera in good light."
          captureLabel="Sign in"
          busy={checkingFace}
          onCapture={onFaceCaptured}
          onCancel={() => setFaceMode(false)}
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
      {faceMode ? null : (
        <Button
          testID="sign-in-face"
          title="Sign in with Face ID"
          variant="outline"
          className="mt-3"
          onPress={() => setFaceMode(true)}
        />
      )}
    </AuthScreen>
  );
}
