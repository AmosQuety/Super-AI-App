// app/features/playground/twins.tsx
// Twin-O-Meter: two photos in, how alike the faces are out.
import { useMutation } from '@apollo/client/react';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { PhotoSlot } from '../../../components/playground/photo-slot';
import { Button } from '../../../components/ui/button';
import { useSaveFailureToast } from '../../../hooks/use-account-save';
import { similarityPercent, twinVerdict } from '../../../libs/playground';
import { deviceFileUpload } from '../../../libs/uploads';
import { COMPARE_FACES } from '../../../services/graphql/operations';

interface CompareData {
  verified?: boolean | null;
  similarity_score?: number | null;
  confidence?: number | null;
}

export default function TwinOMeterScreen() {
  const showFailure = useSaveFailureToast();
  const [first, setFirst] = useState<string | null>(null);
  const [second, setSecond] = useState<string | null>(null);
  const [result, setResult] = useState<{ verified: boolean; percent: number | null } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [compare, { loading }] = useMutation<{
    compareFaces: { success: boolean; error?: string | null; data?: CompareData | null };
  }>(COMPARE_FACES);

  const change = (setter: (uri: string | null) => void) => (uri: string | null) => {
    setter(uri);
    setResult(null);
    setProblem(null);
  };

  const run = async () => {
    if (!first || !second) return;
    setProblem(null);
    try {
      const { data } = await compare({
        variables: {
          image1: deviceFileUpload(first, 'photo-a', 'image/jpeg'),
          image2: deviceFileUpload(second, 'photo-b', 'image/jpeg'),
        },
      });
      const answer = data?.compareFaces;
      if (answer?.success && answer.data) {
        setResult({
          verified: answer.data.verified === true,
          // Older servers send only confidence; the newer one fills similarity_score from it.
          percent: similarityPercent(answer.data.similarity_score ?? answer.data.confidence),
        });
      } else {
        console.log('Twin-O-Meter refused:', answer?.error);
        setProblem('A face was not found in one of the photos. Try clearer photos.');
      }
    } catch (error) {
      showFailure('Twin-O-Meter did not answer', error);
    }
  };

  return (
    <ScrollView className="flex-1 bg-page" contentContainerClassName="p-4 pb-10">
      <View className="flex-row gap-3">
        <PhotoSlot
          testID="twins-photo-a"
          label="Photo A"
          uri={first}
          onChange={change(setFirst)}
          disabled={loading}
        />
        <PhotoSlot
          testID="twins-photo-b"
          label="Photo B"
          uri={second}
          onChange={change(setSecond)}
          disabled={loading}
        />
      </View>
      <Button
        testID="twins-compare"
        title="Compare faces"
        className="mt-5"
        loading={loading}
        disabled={!first || !second || loading}
        onPress={run}
      />
      {problem ? (
        <Text accessibilityRole="alert" className="mt-3 text-center text-sm text-danger">
          {problem}
        </Text>
      ) : null}
      {result ? (
        <View
          testID="twins-result"
          accessible
          accessibilityLabel={`${twinVerdict(result.verified)}${result.percent === null ? '' : `, ${result.percent} percent alike`}`}
          className={`mt-5 rounded-3xl border p-5 ${result.verified ? 'border-success/50 bg-success/10' : 'border-danger/50 bg-danger/10'}`}>
          <View className="flex-row items-center justify-between">
            <Text
              className={`text-lg font-bold ${result.verified ? 'text-success' : 'text-danger'}`}>
              {twinVerdict(result.verified)}
            </Text>
            {result.percent === null ? null : (
              <Text className="text-2xl font-bold text-ink">{result.percent}%</Text>
            )}
          </View>
          {result.percent === null ? null : (
            <View className="mt-3 h-3 overflow-hidden rounded-full bg-raised">
              <View
                className={`h-3 rounded-full ${result.verified ? 'bg-success' : 'bg-danger'}`}
                style={{ width: `${result.percent}%` }}
              />
            </View>
          )}
        </View>
      ) : null}
    </ScrollView>
  );
}
