// app/features/playground/crowd.tsx
// Crowd Scanner: a face and a group photo in, the group photo with that person marked out.
import { useMutation } from '@apollo/client/react';
import { useState } from 'react';
import { Image, ScrollView, Text, View } from 'react-native';
import { PhotoSlot } from '../../../components/playground/photo-slot';
import { Button } from '../../../components/ui/button';
import { useSaveFailureToast } from '../../../hooks/use-account-save';
import { crowdSummary, processedImageUri } from '../../../libs/playground';
import { deviceFileUpload } from '../../../libs/uploads';
import { FIND_FACE_IN_CROWD } from '../../../services/graphql/operations';

export default function CrowdScannerScreen() {
  const showFailure = useSaveFailureToast();
  const [target, setTarget] = useState<string | null>(null);
  const [crowd, setCrowd] = useState<string | null>(null);
  const [result, setResult] = useState<{ summary: string; image: string | null } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [find, { loading }] = useMutation<{
    findFaceInCrowd: {
      success: boolean;
      matches?: number | null;
      processed_image?: string | null;
      error?: string | null;
    };
  }>(FIND_FACE_IN_CROWD);

  const change = (setter: (uri: string | null) => void) => (uri: string | null) => {
    setter(uri);
    setResult(null);
    setProblem(null);
  };

  const run = async () => {
    if (!target || !crowd) return;
    setProblem(null);
    try {
      const { data } = await find({
        variables: {
          target: deviceFileUpload(target, 'face', 'image/jpeg'),
          crowd: deviceFileUpload(crowd, 'group', 'image/jpeg'),
        },
      });
      const answer = data?.findFaceInCrowd;
      if (answer?.success) {
        setResult({
          summary: crowdSummary(answer.matches),
          image: processedImageUri(answer.processed_image),
        });
      } else {
        console.log('Crowd Scanner refused:', answer?.error);
        setProblem('The photos could not be scanned. Try a clearer face photo.');
      }
    } catch (error) {
      showFailure('Crowd Scanner did not answer', error);
    }
  };

  return (
    <ScrollView className="flex-1 bg-page" contentContainerClassName="p-4 pb-10">
      <View className="flex-row gap-3">
        <PhotoSlot
          testID="crowd-target"
          label="The face"
          uri={target}
          onChange={change(setTarget)}
          disabled={loading}
        />
        <PhotoSlot
          testID="crowd-group"
          label="Group photo"
          uri={crowd}
          onChange={change(setCrowd)}
          disabled={loading}
        />
      </View>
      <Button
        testID="crowd-scan"
        title="Scan the group"
        className="mt-5"
        loading={loading}
        disabled={!target || !crowd || loading}
        onPress={run}
      />
      {problem ? (
        <Text accessibilityRole="alert" className="mt-3 text-center text-sm text-danger">
          {problem}
        </Text>
      ) : null}
      {result ? (
        <View testID="crowd-result" className="mt-5 rounded-3xl border border-edge bg-surface p-4">
          <Text accessibilityRole="header" className="text-base font-bold text-ink">
            {result.summary}
          </Text>
          {result.image ? (
            <Image
              source={{ uri: result.image }}
              accessibilityLabel="The group photo with matches marked"
              className="mt-3 aspect-square w-full rounded-2xl"
              resizeMode="contain"
            />
          ) : null}
        </View>
      ) : null}
    </ScrollView>
  );
}
