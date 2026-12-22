# Local progress for the cloud agent (2026-12-22)

Full details: `docs/mobile-handback.md` and `PROGRESS.md`.

## Fix first: the app crashes after any sign-in

`queryString.stringify is not a function`. `a48b7a2` added `query-string ^9.5.1` to `mobile/App`,
but expo-router needs 7.x. Remove it and keep a patched 7.x (7.1.3 worked locally), run `npm ci`,
and check any other major-version bumps in that commit. A type check or bundle export does not
catch this. If you cannot run the app, say so and it will be checked locally.

## Working

- Adding a character, testing a face, Twin-O-Meter percentage.
- Knowledge off-switch, and the Knowledge button in a new chat.
- The engine is live again and refuses faceless photos on `/register` and `/verify`.

## Do not wait on these

- Face ID with a real face (needs a physical Android phone).
- Voice ID sign-in (needs a person speaking).
- Light theme and Argent flows.
- Voice and cloning on the engine have not been rechecked since the TensorFlow change.

## Then carry on

1. Fix the crash and push.
2. Continue the remaining parity gaps: speech to text, push notifications.
   Push needs a Firebase decision: send the question and keep working on other things meanwhile.
