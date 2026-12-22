// app/features/playground/mirror.tsx
// Magic Mirror: a selfie in, the AI's guess at age, gender and mood out.
import { useMutation } from '@apollo/client/react';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { FaceCapture } from '../../../components/face/face-capture';
import { Button } from '../../../components/ui/button';
import { useSaveFailureToast } from '../../../hooks/use-account-save';
import { analysisRows, type FaceAttributes } from '../../../libs/playground';
import { deviceFileUpload } from '../../../libs/uploads';
import { ANALYZE_FACE } from '../../../services/graphql/operations';

export default function MagicMirrorScreen() {
  const showFailure = useSaveFailureToast();
  const [rows, setRows] = useState<{ label: string; value: string }[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [analyze, { loading }] = useMutation<{
    analyzeFaceAttribute: { success: boolean; error?: string | null; data?: FaceAttributes | null };
  }>(ANALYZE_FACE);

  const onCapture = async (uri: string) => {
    setProblem(null);
    try {
      const { data } = await analyze({
        variables: { image: deviceFileUpload(uri, 'selfie', 'image/jpeg') },
      });
      const result = data?.analyzeFaceAttribute;
      const found = analysisRows(result?.data);
      if (result?.success && found.length > 0) {
        setRows(found);
      } else {
        console.log('Magic Mirror refused:', result?.error);
        setProblem('No face was found. Try again with your whole face in good light.');
      }
    } catch (error) {
      showFailure('Magic Mirror did not answer', error);
    }
  };

  return (
    <ScrollView className="flex-1 bg-page" contentContainerClassName="p-4 pb-10">
      {rows ? (
        <View testID="mirror-result" className="rounded-3xl border border-edge bg-surface p-5">
          <Text accessibilityRole="header" className="mb-3 text-lg font-bold text-ink">
            The mirror says
          </Text>
          {rows.map((row) => (
            <View key={row.label} className="flex-row justify-between border-b border-edge py-3">
              <Text className="text-base text-ink-muted">{row.label}</Text>
              <Text className="text-base font-semibold text-ink">{row.value}</Text>
            </View>
          ))}
          <Text className="mt-3 text-xs text-ink-subtle">
            These are the AI&apos;s guesses, for fun.
          </Text>
          <Button
            title="Try again"
            variant="outline"
            className="mt-4"
            onPress={() => setRows(null)}
          />
        </View>
      ) : (
        <>
          <FaceCapture
            instruction="Look into the mirror and pull a face."
            captureLabel="Read my face"
            busy={loading}
            onCapture={onCapture}
            onCancel={() => router.back()}
          />
          {problem ? (
            <Text accessibilityRole="alert" className="mt-3 text-center text-sm text-danger">
              {problem}
            </Text>
          ) : null}
        </>
      )}
    </ScrollView>
  );
}
