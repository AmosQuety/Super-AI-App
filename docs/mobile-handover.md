# Mobile parity handover (2026-12-22)

For a coding agent running on the developer's own machine, with the Android emulator, the local
backend and Argent. The work below was written in a cloud workspace without an emulator: every
branch passes the type check, lint, unit tests, the client-schema test and an Android JS bundle
export, but **nothing has been run on a device**. Your job is to run it, fix what breaks, and
finish what is left, on `fix-issues-branch`.

**Start from `fix-issues-branch`** (2026-12-22): `git fetch origin && git checkout fix-issues-branch`.
The developer chose to collect all Super AI App fixes on this one branch and merge it into
`master` once, instead of merging (and deploying) each branch separately. It holds `master`, the
eight mobile branches below (fast-forwarded in order, no conflicts) and `security/dependency-fixes`
(dependency updates for the security advisories). Because dependencies changed, run `npm ci` in
`backend`, `web`, `mobile/App` and `packages/ai-orchestrator` before anything else.

Read first: `PROGRESS.md` (Now and Next), then `mobile-web-parity-implementation_plan.md`, START
HERE sections B (environment), C (checks) and G (working rules), and section 8.5 (local database
and the cloud side effects that remain).

## Rules for you

- Work only on `fix-issues-branch`; the `mobile-parity/*` branches below are history now. **Do not merge into `master`, push to
  `master` or deploy anything** without the developer's yes in their own words: Render deploys
  the backend from `master`.
- Commit as the developer, with no co-author line and no assistant attribution anywhere (commit
  messages, PR text, files):
  `git -c user.name="Nabasa Amos" -c user.email=amosnabasa4@gmail.com commit -m "fix(mobile): ..."`.
  One-line Conventional Commit messages.
- Pushing fixes to `fix-issues-branch` is fine. Opening a pull request needs the developer's yes.
- Use only the test account `agent-test@xemora.local` (password: the Argent secret
  `XEMORA_TEST_PASSWORD`; never print it). Use only your own face and voice samples that the
  developer agrees to, or generated test media; do not enrol other people.
- Do not change the backend unless a feature cannot work without it; if you must, keep it on the
  branch and say so in your report. Do not add packages beyond what `package.json` lists without
  asking.
- Never commit `.env` files, keys or test media with real faces or voices.
- Keep `PROGRESS.md` current on `fix-issues-branch`.

## The eight branches

Each branch is stacked on the one before it, and all eight are already in `fix-issues-branch`, in
this order:

| # | Branch | Adds | Main files |
|---|--------|------|------------|
| 1 | `mobile-parity/security-center` | Profile, Security activity (own audit events); Retry no longer re-sends a message the server already answered | `app/features/security/`, `libs/security-events.ts`, `libs/chat-start.ts` (`findSavedExchange`) |
| 2 | `mobile-parity/chat-delete-message` | Long press a chat message: Copy, or Delete (server delete after a confirm) | `app/features/chats/[id].tsx` |
| 3 | `mobile-parity/face-id` | File uploads for GraphQL; Sign in with Face ID; Profile, Face ID setup, update, turn off; `expo-camera` plugin | `libs/uploads.ts`, `libs/apollo-client.ts`, `components/face/face-capture.tsx`, `app/auth/sign-in.tsx`, `app/features/account/face-id.tsx` |
| 4 | `mobile-parity/voice-id-and-cloning` | Voice ID sign-in (read a code aloud); Profile, Voice ID setup and removal; Voice tools, Clone your voice; `expo-av` plugin | `components/voice/voice-recorder.tsx`, `components/auth/voice-sign-in.tsx`, `app/features/account/voice-id.tsx`, `app/features/voice/clone.tsx`, `libs/voice-id.ts` |
| 5 | `mobile-parity/chat-documents` | Chat, Knowledge: add PDF/TXT/MD/DOC/DOCX up to 15 MB, see status, switch documents on or off for answers | `components/chat/knowledge-sheet.tsx`, `hooks/use-knowledge-documents.ts`, `libs/documents.ts` |
| 6 | `mobile-parity/face-playground` | Home card Face Playground: Magic Mirror, Twin-O-Meter, Crowd Scanner | `app/features/playground/`, `components/playground/photo-slot.tsx`, `libs/playground.ts` |
| 7 | `mobile-parity/playground-characters` | Playground, Characters: workspaces, add people, test a face | `app/features/playground/characters.tsx` |
| 8 | `mobile-parity/change-email` | Profile, Change email (needs current password); Face ID offered right after sign-up | `app/features/account/change-email.tsx`, `app/auth/sign-up.tsx` |

All paths above are under `mobile/App/`. `PROGRESS.md` has a paragraph per
branch with the decisions taken.

Commit every fix on `fix-issues-branch` and say in the message which feature it fixes; do not
go back to the old branches.

## Dependency and security changes on this branch

From `security/dependency-fixes` (all 12 critical advisories fixed; checks passed in the cloud):

- Packages updated within their ranges in all four projects (`npm audit fix`). Backend: `sqlite3`
  removed (unused). Web: the sentiment worker now uses `@huggingface/transformers` 3 instead of
  `@xenova/transformers` 2; **check Voice sentiment in a browser**, since the model download could
  not be tested in the cloud.
- Mobile: `query-string` 9.5 added as a direct dependency, because the newer
  `@react-navigation/core` no longer installs it and `expo-router` still requires it. Watch for
  deep links or routes with query parameters behaving differently.
- Web and mobile: the new password minimum is checked on `password.length` (as the backend does),
  because zod 4.6 counts `.min()` in code points.
- Not fixed, by choice: Apollo Server 3 (needs the move to `@apollo/server`), web dev tools (Lighthouse
  CI, size-limit) and Expo SDK 53 build tooling (needs an Expo upgrade).

## Build and run on the emulator

1. Start the environment as in the plan, section B: Docker containers, the backend through
   `./scripts/local-env.sh npm run dev` (port 4001), the `Xemora_Pixel_API_35` emulator, Metro on
   port 8082 and `adb reverse tcp:8082 tcp:8082`.
2. Install packages: `cd mobile/App && npm ci` (and `npm ci` in `backend` if it is not installed).
3. **Rebuild the native app once.** `app.json` now lists the `expo-camera` and `expo-av` plugins
   (camera and microphone permission texts), so the installed debug build is out of date:
   `npx expo prebuild --platform android` and then
   `cd android && ./gradlew app:installDebug -PreactNativeArchitectures=x86_64`
   (or `npx expo run:android --port 8082`). After a fresh install set the dev server host to
   `localhost:8082` as the plan describes.
4. Emulator camera and microphone: in the AVD's extended controls, set the front camera to
   Webcam0 or VirtualScene and allow the host microphone (Microphone: "Virtual microphone uses
   host audio input"). Start the emulator **without** `-no-audio` for the voice tests.
5. Face and voice need the AI engine: the backend's `PYTHON_FACE_SERVICE_URL`. If it points to
   the hosted engine, it may be asleep at first; allow a slow first call. Enrolling a face or a
   voice stores biometric data with that engine and in Supabase storage (see plan 8.5), so use the
   test account only.

Checks before calling anything done (plan section C): `npx tsc --noEmit`, `npx eslint "**/*.{js,jsx,ts,tsx}"`
(one old warning in `hooks/use-file-picker.ts` is expected), `npx prettier -c .`, `npm test`,
backend `npm run test:clients` (95 client documents), and the Argent flows.

## Test plan, in this order

### 1. Voice ID setup first (the biggest risk)

The recorder (`components/voice/voice-recorder.tsx`, constant `SPEECH_RECORDING`) records
16 kHz mono AAC in an `.m4a` file and uploads it as `audio/m4a` (`libs/uploads.ts`,
`deviceFileUpload`). The web sends browser MediaRecorder audio, which is WebM/Opus named `.wav`.
The voice engine is not in this repository, so whether it reads `.m4a` is unknown.

- Profile, Voice ID, Set up Voice ID, read the passage, Turn on Voice ID.
- Pass: a success toast and the status turns On (`me.hasVoiceRegistered`). The backend sets that
  flag only when the engine's message says "successfully", so read the backend log
  (`registerVoice`, `voiceCloningService.registerVoice`) as well as the screen.
- If the engine refuses the audio: first check the backend log for the engine's error. Options,
  in order of preference: (a) Android `outputFormat` WEBM (9) with encoder OPUS (Android's
  `MediaRecorder.AudioEncoder.OPUS` is 7; expo-av's enum does not name it, so check that the raw
  number is accepted on the emulator), extension `.webm`, type `audio/webm`, which matches what
  the web really sends;
  (b) record WAV (not possible with Android's MediaRecorder; would need another package, ask
  first); (c) convert on the backend (a backend change, ask first). Then rerun this test before
  anything else that uses voice.

### 2. Voice ID sign-in

Sign out, Sign In, Voice ID, enter the test email, Get my code, read the six digits, Sign in.
The code lives 60 seconds (Redis). A refused attempt fetches a new code automatically. Check a
wrong-voice attempt is refused with the server's message and does not sign anyone out.

### 3. Voice cloning

Voice tools, Clone your voice. With a voice on: type a sentence, Speak in my voice, wait (polls
`GetVoiceJobStatus` every 3 seconds for up to 6 minutes), Play. Without a voice: the consent
switch, then the recorder. Also open the finished job from AI tasks (a voice clone row opens
`/features/voice/clone?taskId=...`).

### 4. Face ID

Profile, Face ID, Set up (front camera), then sign out and Sign In, Face ID. Check: the camera
permission prompt, a recognised face signs in, a covered face is refused with the server's
message, Update and Turn off work. Sign up a new throwaway account and check Face ID setup opens
with "One last step" and Skip for now.

### 5. Uploads in general

The multipart request is built in `libs/uploads.ts` and sent through the Apollo HTTP link's fetch
(`libs/apollo-client.ts`). It was checked against a local Apollo 3 server with
graphql-upload-minimal and csrfPrevention (accepted with the `apollo-require-preflight` header,
refused without), but not from React Native. If an upload fails with HTTP 400 or "Missing
multipart field", log the request in `uploadAwareFetch` and compare with the spec order:
`operations`, `map`, then file parts `0`, `1`.

### 6. Chat

- Knowledge: add a small PDF, watch Reading change to Ready (polls every 8 seconds), ask a
  question only the document answers, switch it off and ask again.
- Long press a message: Copy shows "Copied"; Delete asks, then removes it; reopen the chat and
  it stays gone.
- Retry: turn the emulator's network off just after sending (or stop the backend after it saves
  the reply), then Retry. Pass: the saved reply appears and the message is not sent twice.

### 7. Face Playground and Characters

Magic Mirror (selfie), Twin-O-Meter (two photos, camera and gallery), Crowd Scanner (a face and a
group photo; the marked photo shows), Characters (make a workspace, add a person, test a photo).
Check Twin-O-Meter's percentage looks right: the app reads a similarity of 1 or less as a
fraction (`libs/playground.ts`, `similarityPercent`); fix it if the engine sends 0 to 1 values
above 1 or percentages below 1.

### 8. Profile, Security activity and Change email

Security activity lists recent events (try a wrong password first so one shows). Change email
with a wrong password is refused; with the right one the new email shows in Profile; change it
back afterwards.

Record each working flow as an Argent flow in `mobile/App/.argent/flows/` (see the existing
`qa-*.yaml`), passing twice in a row, and check every new screen in dark and light themes.

## Backend operations each feature uses

| Feature | Operations |
|---------|------------|
| Security activity | `GetMySecurityEvents` (`securityAuditLogs`, no `userId`) |
| Retry check | `GetChatHistory` |
| Delete message | `DeleteMessage` |
| Face ID | `LoginWithFace`, `RegisterUserFace`, `RemoveFace`, `BiometricStatus` (`me.hasFaceRegistered`, `me.hasVoiceRegistered`) |
| Voice ID | `GetVoiceLoginChallenge`, `LoginWithVoice`, `RegisterVoice`, `RemoveVoice` |
| Voice cloning | `RegisterVoice`, `CloneVoice`, `GetVoiceJobStatus`, `GetVoiceCloneTask` (`task.resultReference`) |
| Knowledge | `GetKnowledgeDocuments` (`me.documents`), `UploadDocument`, `SendMessageWithResponse` with `activeDocumentIds` |
| Face Playground | `AnalyzeFace` (`analyzeFaceAttribute`), `CompareFaces`, `FindFaceInCrowd` |
| Characters | `GetWorkspacesWithFaces` (`myWorkspaces`), `CreateWorkspace`, `AddWorkspaceCharacter`, `VerifyInWorkspace` |
| Change email | `UpdateProfile` with `currentPassword` |

All are defined in `mobile/App/services/graphql/operations.ts`, except `DeleteMessage` and the
chat history and send mutations, which live in `app/features/chats/[id].tsx`.

## Known gaps (not built)

- **Push notifications.** The backend sends Web Push (VAPID) to browsers only. Mobile needs
  `expo-notifications`, a Firebase project (google-services.json and FCM credentials; an APNs key
  for iOS) and a backend change to store Expo push tokens and send through Expo's push service.
  This is the developer's decision; do not start it without their yes. Finished work already
  shows on AI tasks.
- **Speech to text.** The web's Voice Lab transcript uses the browser's speech recognition; mobile
  would need a native speech-recognition package, which needs the developer's yes.
- **Chat reply formatting** exists only on the developer's computer (`libs/markdown.ts`,
  `components/chat/formatted-text.tsx`, `code-block.tsx`; the branch
  `mobile-parity/chat-formatting` holds only notes). It touches the same message bubble as the
  long-press change in branch 2, so expect a small conflict in `app/features/chats/[id].tsx`.
- Not ported on purpose: the web's mini games (not reachable from any web page) and the admin
  Users page.

## What to report back

Per feature: passed on the emulator, fixed (commit ids), or still failing (what you saw, the log
line). Then the state of `fix-issues-branch` and whether it is ready for the developer's decision
to merge it into `master`.
