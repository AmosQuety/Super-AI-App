// app/features/playground/characters.tsx
// Characters, as on the web: a workspace ("universe") holds named faces. Add people to it, then
// test a photo to see whether the AI knows who it is. Recognition stays inside the workspace.
import { useMutation, useQuery } from '@apollo/client/react';
import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { PhotoSlot } from '../../../components/playground/photo-slot';
import { Button } from '../../../components/ui/button';
import { useToast } from '../../../components/ui/toast';
import { useSaveFailureToast } from '../../../hooks/use-account-save';
import { useAppTheme } from '../../../hooks/use-app-theme';
import { matchConfidence, pickWorkspace } from '../../../libs/playground';
import { deviceFileUpload } from '../../../libs/uploads';
import {
  ADD_WORKSPACE_CHARACTER,
  CREATE_WORKSPACE,
  GET_WORKSPACES_WITH_FACES,
  VERIFY_IN_WORKSPACE,
} from '../../../services/graphql/operations';

interface Face {
  id: string;
  name: string;
  imageUrl?: string | null;
}

interface Workspace {
  id: string;
  name: string;
  isDefault?: boolean | null;
  faces?: Face[] | null;
}

type Mode = 'view' | 'add' | 'test';

export default function CharactersScreen() {
  const { palette } = useAppTheme();
  const { showSuccess, showError } = useToast();
  const showFailure = useSaveFailureToast();
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>('view');
  const [creating, setCreating] = useState(false);
  const [newWorkspace, setNewWorkspace] = useState('');
  const [name, setName] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<{
    found: boolean;
    name?: string | null;
    confidence: number | null;
  } | null>(null);

  const { data, loading, refetch } = useQuery<{ myWorkspaces: Workspace[] }>(
    GET_WORKSPACES_WITH_FACES,
    { fetchPolicy: 'cache-and-network' }
  );
  const [createWorkspace, { loading: savingWorkspace }] = useMutation<{
    createWorkspace: { id: string; name: string };
  }>(CREATE_WORKSPACE);
  const [addCharacter, { loading: adding }] = useMutation<{
    addWorkspaceCharacter: { success: boolean; message: string };
  }>(ADD_WORKSPACE_CHARACTER);
  const [verify, { loading: testing }] = useMutation<{
    verifyFaceInWorkspace: {
      success: boolean;
      message: string;
      user?: { name?: string | null } | null;
    };
  }>(VERIFY_IN_WORKSPACE);

  const workspaces = useMemo(() => data?.myWorkspaces ?? [], [data]);
  const active = pickWorkspace(workspaces, chosenId);
  const faces = active?.faces ?? [];

  const switchMode = (next: Mode) => {
    setMode(next);
    setPhoto(null);
    setName('');
    setTestResult(null);
  };

  const saveWorkspace = async () => {
    const title = newWorkspace.trim();
    if (!title) return;
    try {
      const { data: created } = await createWorkspace({ variables: { name: title } });
      if (created?.createWorkspace.id) setChosenId(created.createWorkspace.id);
      setNewWorkspace('');
      setCreating(false);
      showSuccess('Workspace made', title);
      refetch().catch(() => undefined);
    } catch (error) {
      showFailure('The workspace was not made', error);
    }
  };

  const enrol = async () => {
    if (!active || !photo || !name.trim()) return;
    try {
      const { data: result } = await addCharacter({
        variables: {
          image: deviceFileUpload(photo, 'character', 'image/jpeg'),
          workspaceId: active.id,
          name: name.trim(),
        },
      });
      if (result?.addWorkspaceCharacter.success) {
        showSuccess('Added', `${name.trim()} is now in ${active.name}.`);
        switchMode('view');
        refetch().catch(() => undefined);
      } else {
        showError('Not added', result?.addWorkspaceCharacter.message || 'Try a clearer photo.');
      }
    } catch (error) {
      showFailure('Not added', error);
    }
  };

  const test = async () => {
    if (!active || !photo) return;
    setTestResult(null);
    try {
      const { data: result } = await verify({
        variables: { image: deviceFileUpload(photo, 'test', 'image/jpeg'), workspaceId: active.id },
      });
      const answer = result?.verifyFaceInWorkspace;
      setTestResult({
        found: answer?.success === true,
        name: answer?.user?.name,
        confidence: answer?.success ? matchConfidence(answer.message) : null,
      });
    } catch (error) {
      showFailure('The test did not run', error);
    }
  };

  if (loading && !data) {
    return (
      <View className="flex-1 items-center justify-center bg-page">
        <ActivityIndicator size="large" color={palette.accent} />
      </View>
    );
  }

  return (
    <ScrollView className="flex-1 bg-page" contentContainerClassName="p-4 pb-10">
      <Text className="mb-2 text-sm font-semibold text-ink">Workspace</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8 }}>
        {workspaces.map((workspace) => {
          const selected = workspace.id === active?.id;
          return (
            <TouchableOpacity
              key={workspace.id}
              onPress={() => {
                setChosenId(workspace.id);
                switchMode('view');
              }}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              className={`min-h-[40px] justify-center rounded-full border px-4 ${
                selected ? 'border-action bg-action/15' : 'border-edge bg-surface'
              }`}>
              <Text className={`text-sm font-semibold ${selected ? 'text-ink' : 'text-ink-muted'}`}>
                {workspace.name}
              </Text>
            </TouchableOpacity>
          );
        })}
        <TouchableOpacity
          testID="characters-new-workspace"
          onPress={() => setCreating((value) => !value)}
          accessibilityRole="button"
          accessibilityLabel="Make a new workspace"
          className="min-h-[40px] flex-row items-center justify-center rounded-full border border-dashed border-edge px-4">
          <Ionicons name="add" size={16} color={palette.inkMuted} />
          <Text className="ml-1 text-sm font-semibold text-ink-muted">New</Text>
        </TouchableOpacity>
      </ScrollView>

      {creating ? (
        <View className="mt-3 flex-row items-center gap-2">
          <TextInput
            value={newWorkspace}
            onChangeText={setNewWorkspace}
            placeholder="Name, for example Family"
            placeholderTextColor={palette.inkSubtle}
            accessibilityLabel="New workspace name"
            maxLength={40}
            className="min-h-[44px] flex-1 rounded-xl border border-edge bg-field px-3 text-base text-ink"
          />
          <Button
            title="Make"
            loading={savingWorkspace}
            disabled={!newWorkspace.trim() || savingWorkspace}
            onPress={saveWorkspace}
          />
        </View>
      ) : null}

      {!active ? (
        <Text className="mt-6 text-center text-sm text-ink-muted">
          Make a workspace to start adding people.
        </Text>
      ) : mode === 'view' ? (
        <View className="mt-5">
          <View className="mb-3 flex-row gap-3">
            <Button
              testID="characters-add"
              title="Add a person"
              className="flex-1"
              onPress={() => switchMode('add')}
            />
            <Button
              testID="characters-test"
              title="Test a face"
              variant="outline"
              className="flex-1"
              disabled={faces.length === 0}
              onPress={() => switchMode('test')}
            />
          </View>
          {faces.length === 0 ? (
            <Text className="py-8 text-center text-sm text-ink-muted">
              No one in {active.name} yet.
            </Text>
          ) : (
            <View className="flex-row flex-wrap gap-3">
              {faces.map((face) => (
                <View
                  key={face.id}
                  testID="characters-face"
                  className="w-[30%] items-center rounded-2xl border border-edge bg-surface p-2">
                  {face.imageUrl ? (
                    <Image
                      source={{ uri: face.imageUrl }}
                      accessibilityLabel={face.name}
                      className="aspect-square w-full rounded-xl"
                    />
                  ) : (
                    <View className="aspect-square w-full items-center justify-center rounded-xl bg-raised">
                      <Ionicons name="person" size={28} color={palette.inkSubtle} />
                    </View>
                  )}
                  <Text numberOfLines={1} className="mt-1 text-xs font-semibold text-ink">
                    {face.name}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </View>
      ) : (
        <View className="mt-5 rounded-3xl border border-edge bg-surface p-4">
          <Text accessibilityRole="header" className="mb-3 text-lg font-bold text-ink">
            {mode === 'add' ? `Add a person to ${active.name}` : `Who is this, in ${active.name}?`}
          </Text>
          {mode === 'add' ? (
            <TextInput
              testID="characters-name"
              value={name}
              onChangeText={setName}
              placeholder="Their name"
              placeholderTextColor={palette.inkSubtle}
              accessibilityLabel="Name of the person"
              maxLength={40}
              className="mb-3 min-h-[44px] rounded-xl border border-edge bg-field px-3 text-base text-ink"
            />
          ) : null}
          <View className="flex-row">
            <PhotoSlot
              label={mode === 'add' ? 'Their face' : 'Face to test'}
              uri={photo}
              onChange={(uri) => {
                setPhoto(uri);
                setTestResult(null);
              }}
              disabled={adding || testing}
            />
          </View>
          {testResult ? (
            <View
              testID="characters-test-result"
              accessibilityLiveRegion="polite"
              className={`mt-4 rounded-2xl border p-4 ${
                testResult.found
                  ? 'border-success/50 bg-success/10'
                  : 'border-danger/50 bg-danger/10'
              }`}>
              <Text
                className={`text-base font-bold ${testResult.found ? 'text-success' : 'text-danger'}`}>
                {testResult.found
                  ? `That's ${testResult.name || 'someone in this workspace'}`
                  : 'No match in this workspace'}
              </Text>
              {testResult.found && testResult.confidence !== null ? (
                <Text className="mt-1 text-sm text-ink-muted">{testResult.confidence}% sure</Text>
              ) : null}
            </View>
          ) : null}
          <Button
            title={mode === 'add' ? 'Add to workspace' : 'Test'}
            className="mt-4"
            loading={mode === 'add' ? adding : testing}
            disabled={!photo || (mode === 'add' ? !name.trim() || adding : testing)}
            onPress={mode === 'add' ? enrol : test}
          />
          <Button
            title="Back"
            variant="outline"
            className="mt-3"
            disabled={adding || testing}
            onPress={() => switchMode('view')}
          />
        </View>
      )}
      <Text className="mt-5 px-1 text-xs text-ink-subtle">
        Add only people who agree to have their face used here.
      </Text>
    </ScrollView>
  );
}
