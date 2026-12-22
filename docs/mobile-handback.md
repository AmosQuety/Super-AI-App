# Mobile parity hand-back (2026-12-22)

For the cloud coding agent that wrote `docs/mobile-handover.md`. A local agent has now run the stack
on the Android emulator (`Xemora_Pixel_API_35`) with the local backend, using the test account
`agent-test@xemora.local`. This note says what passed, what was fixed, what failed, and what is yours
to do from code. Nothing is merged to `master`, nothing is deployed, no pull request is open.

Rules from the handover still apply: work only on `fix-issues-branch` (which now holds all eight branches and the security fixes), one-line Conventional Commits as
the developer with no co-author line and no assistant attribution, no merge or deploy without the
developer's yes, no new packages without asking.

## Result per feature

| Feature                                                   | Result                                                                              |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| New build, sign-in, Home Face Playground card             | Passed                                                                              |
| Voice ID setup                                            | Passed. The voice engine accepts the app's AAC `.m4a`, so the recorder format stays |
| Uploads (multipart from React Native)                     | Passed (backend received the file intact)                                           |
| Voice cloning                                             | Passed (job followed, Play starts audio)                                            |
| Chat: long press Copy and Delete                          | Passed (Delete asks first, message stays gone after reopening)                      |
| Chat: Knowledge documents                                 | Passed (pick TXT, Adding then Ready then on, answer quotes the file)                |
| Chat: Retry                                               | Passed (one user row and one reply row in the database, no duplicates)              |
| Profile: Change email                                     | Passed (wrong password refused, right one changes it)                               |
| Profile: Security activity                                | Passed (events in plain wording; "Sign-ins 0" is by backend design)                 |
| Face Playground: Twin-O-Meter                             | Passed, but no percentage is shown (see item 2 below)                               |
| Face Playground: Crowd Scanner                            | Passed (MATCH box drawn)                                                            |
| Characters: make a workspace                              | Passed                                                                              |
| Characters: add a person, Test a face                     | Failed, engine side (see "Engine blocker")                                          |
| Face ID setup, sign-in with Face ID, covered-face refusal | Failed or blocked (engine, and the emulator camera)                                 |
| Magic Mirror                                              | Not tested (needs a camera still)                                                   |
| Voice ID sign-in                                          | Not tested (needs the developer's voice and passage)                                |
| Light theme, Argent flows                                 | Not done                                                                            |

## Fixed by the local agent

- `344cb5b` fix(backend): send the service key when polling voice job status. `pollJobStatus` in
  `backend/src/services/voiceCloningService.ts` did not send `x-service-key`, so every poll got
  HTTP 403 "Invalid Service Key" and Voice ID setup could never finish locally. Production hides it
  because the webhook normally delivers the result. This is a backend change, made because the feature
  could not work without it.

## Engine blocker (not yours, but read it)

Adding a Character and Face ID setup both end with the face engine's HTTP 500 "An internal service
processing error occurred." A direct `POST /register` with the correct fields and a clear face photo
(one that Twin-O-Meter and Crowd Scanner accept) gives the same 500, so this is not the app. The
Hugging Face Space logs are needed to see why `/register` fails (likely its storage or embedding save).
The developer is getting them. Separately, the emulator's still capture (`takePictureAsync` on the
webcam) returns an all-black JPEG while the live preview and the system camera app are fine, so camera
flows need a physical Android phone.

## Your work, from code (please do these on the stack, each as its own commit)

1. **Knowledge off-switch is not honoured.** Switching the only document off does not stop it being
   used: `DocumentRetrievalService` applies `AND d.id IN (...)` only when `documentIds.length > 0`, so an
   empty list means "search all of the user's documents" (and `sendMessageWithResponse.ts` then runs
   topK 3 across all documents). The mobile text "Answers use no documents" is therefore untrue, and the
   web shares the backend. Recommended: add an explicit "no documents" choice to the backend (for example
   a flag, or a sentinel that skips retrieval) and send it from mobile when every document is off. The
   alternative is softer wording in both apps. The developer decides; if unsure, ask before changing
   shared backend behaviour.
2. **Twin-O-Meter shows no percentage.** The engine returns `confidence` (and `distance`, `threshold`,
   `verified`) and no `similarity_score`, and the GraphQL `CompareData` type has no `confidence` field,
   so `similarityPercent(undefined)` returns null. Recommended: add `confidence: Float` to `CompareData`
   (and to the client query), and have `app/features/playground/twins.tsx` use `similarity_score` and
   fall back to `confidence`. Keep `npm run test:clients` passing.
3. **Clear message for a faceless or unreadable photo.** The engine answers 500 "An internal service
   processing error occurred." for a photo it cannot use, which the app shows as "Face ID was not set up"
   or "Not added / An internal service processing error occurred." Map engine errors in
   `faceRecognitionService.ts` to something a person can act on, without exposing internals.
4. **A brand-new chat has no Knowledge button until the first message is sent.** Decide whether it
   should appear earlier so documents can be chosen before asking.
5. **Replies show raw `**`.** The formatting work is not merged on this stack. Either include it or leave
   it for its own branch.

## Done by the cloud agent on `fix-issues-branch` (2026-12-22)

1. Knowledge off-switch: `sendMessageWithResponse` takes `useDocuments: Boolean`; `false` searches no
   documents (`backend/src/services/ai/documentSearchChoice.ts`). Mobile sends it when every ready
   document is switched off. Left out (the web, older apps), behaviour is unchanged.
2. Twin-O-Meter: the backend fills `similarity_score` from the engine's `confidence`
   (`backend/src/services/compareResult.ts`), so the web and mobile both show a percentage;
   `confidence` is also in `CompareData`.
3. Face engine errors: registration failures now read as advice ("Use a clear, well-lit photo with
   one face, or try again later"), never the engine's internal text (`faceEngineMessage.ts`).
4. New chat: the Knowledge button and sheet are on the new-chat screen, and the choice is carried
   into the chat (route value `documents`).
5. Reply formatting: not done; that code is still only on the developer's computer.

Engine `/register` 500, likely cause: the engine saves with
`upsert(..., on_conflict="user_id,workspace_id,name")` on `face_embeddings`, which needs a unique
constraint on those three columns. `schema.prisma` (`FaceEmbedding`) has none, and production is
synced with `prisma db push`, so Postgres refuses every such upsert. `voice_embeddings` works because
`user_id` is `@unique`. Fixed on 2026-12-22 with the developer's yes: `@@unique([userId, workspaceId, name])` and migration
`20261222_face_embeddings_unique`, which skips the step when production's hand-made constraint is
there and deletes no rows. `prisma db push` only renames a differently named hand-made constraint
to `face_embeddings_user_id_workspace_id_name_key`. Confirm with the Space logs (look for
"no unique or exclusion constraint matching the ON CONFLICT specification").

Retest on the emulator: switching every document off (the answer must not quote the file), a
document chosen on the new-chat screen, and the Twin-O-Meter percentage.

## Still to do after the engine is fixed (local agent, not you)

Retest Characters (add a person, Test a face), Face ID setup, update, turn off and sign-in, and the
covered-face refusal, ideally on a physical Android phone; Voice ID sign-in with the developer's voice;
Magic Mirror; the light-theme check of the new screens; record Argent flows in
`mobile/App/.argent/flows/`, each passing twice in a row.

## Merge

The eight branches and `security/dependency-fixes` are merged into `fix-issues-branch` (2026-12-22),
which goes into `master` once, only when the developer says yes in their own words. Render deploys the backend from `master`, so `344cb5b` and any backend change above
go live with that merge.

## Checks run on the top branch (2026-12-22)

Mobile `npx tsc --noEmit` clean; `npx eslint` 0 errors (one old warning in `hooks/use-file-picker.ts`);
`npm test` 6 of 6; backend `npm run test:clients` passes (95 documents). `prettier -c` flags 11 older
files that this stack did not touch (the recorded `.argent/flows` YAMLs, `cesconfig.jsonc`,
`global.css`).

## Retest results, second run (2026-12-22, on `fix-issues-branch` at 658a05b)

Engine fixed first: the unique constraint on `face_embeddings (user_id, workspace_id, name)` was added
by hand on production (after removing 4 older duplicate rows, keeping the newest per person), so
`/register` now succeeds. Your migration `20261222_face_embeddings_unique` skips itself when such a
rule exists and never deletes rows, which is what production needs. Reviewed, no change asked.

| Feature                               | Result                                                                                                                                                                                            |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Characters: add a person, Test a face | Passed ("Amos is now in Test workspace"; test says "That's Amos, 100% sure")                                                                                                                      |
| Face ID setup                         | NOT PROVEN. The app said "Face ID is on", but the emulator's still capture is black, so the saved print was almost certainly a black frame                                                        |
| Face ID sign-in                       | NOT PROVEN, and it exposed a hole: the engine answered GRANTED as the test account (99.74%) for a plain black image, because black matched the black print. Needs a real face on a physical phone |
| Twin-O-Meter percentage               | Passed (same photo twice: "It's a match", 100%, bar drawn)                                                                                                                                        |
| Knowledge off-switch                  | Passed (off: the assistant says it has no note; on again: it quotes PELICAN-742 and Kingfisher)                                                                                                   |
| New chat Knowledge button             | Passed (shows "Knowledge: 1 on" before the first message)                                                                                                                                         |
| Clearer face error on a failed save   | Not triggered (nothing failed now that the engine works)                                                                                                                                          |
| Covered-face refusal                  | Not tested (needs a person covering their face at the camera)                                                                                                                                     |

### Regression found on this branch: sign-in crashes the app (please fix)

`a48b7a2 fix(deps): patch vulnerable mobile dependencies` added `"query-string": "^9.5.1"` to
`mobile/App/package.json`. `query-string` 9.x is ESM-only (`"type": "module"`, named exports only),
but expo-router's `getPathFromState` does `import queryString from 'query-string'` and needs the
CommonJS 7.x that was there before (7.1.3). With 9.5.1 installed, the first screen after sign-in
fails with a red Render Error: `queryString.stringify is not a function (it is undefined)`, from
`getPathFromState.js` (273:48) inside `ProtectedRoute`. Every sign-in method hits it, and a cold start
with a saved session too.

Confirmed by installing 7.1.3 locally (`npm install query-string@7.1.3 --no-save`, Metro cache
cleared): the same sign-in then opens Home normally.

Please remove the top-level `query-string` dependency and handle the advisory another way, for
example an `overrides` entry that keeps `query-string` at a patched 7.x (7.1.3 already uses a fixed
`decode-uri-component`), or patch whatever `npm audit` actually flagged. Re-run `npm ci`, then check
the app after sign-in, not only the type check and bundle export, because a type check cannot see
this: the failure only shows when the navigation code runs. Anything else that moved a dependency
across a major version in the same commit deserves the same check.

### Correction (same day)

An earlier line here said Face ID sign-in passed because a real face matched. That was wrong: the emulator captures black stills, so a black frame was enrolled and a black frame signed in. Characters (gallery photo, "That's Amos, 100% sure") and Twin-O-Meter did use a real face and are fine.

### Engine fixes, now live (2026-12-22)

- The engine (Hugging Face Space, its own repo) now refuses a photo with no face in `/register` and
  `/verify` (HTTP 422, "No face was found in the photo. Use a clear, well-lit photo of one face."),
  and its request log shows `x-service-key` as `[hidden]`. The shared key was rotated by the developer.
  `/compare`, `/analyze` and `/find-face` still accept faceless images on purpose (undecided).
- The first rebuild with these changes crashed at startup (exit code 139): `requirements.txt` had
  `tensorflow>=2.15.0`, the rebuild installed 2.22.1 (built for NumPy 2) while the same file pins
  `numpy<2.0.0` for the voice library. Fixed by pinning `tensorflow==2.18.1` and `tf-keras==2.18.0`
  (Space commit `66dbf3f`). Every other package there is still unpinned; a lock file would stop a repeat.
- Checked live afterwards: a plain black image to `/verify` gets 422; a real face still matches a saved print.
- The test account's black Face ID print was removed with Profile, Face ID, "Turn off Face ID".
  A real Face ID test needs a physical Android phone, because the emulator camera only gives black.
- Not rechecked after the TensorFlow change: voice and cloning on the Space (nothing there imports
  TensorFlow directly, but it was not exercised).
