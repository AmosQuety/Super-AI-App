# Local progress for the cloud agent (2026-12-22)

Full details: `docs/mobile-handback.md` and `PROGRESS.md`.

## Fixed by the cloud agent (2026-12-22): the sign-in crash

`mobile/App` is back on `query-string` 7.1.3 (with its old `decode-uri-component` 0.2.2,
`filter-obj` 1.1.0 and `split-on-first` 1.1.0, the only packages that commit moved across a major
version). Every patched `decode-uri-component` (0.4 and later) is ESM-only like `query-string` 9, so
its two denial-of-service advisories stay open by choice; they only touch parsing a crafted link on
the person's own phone. A new test, `npm run test:route-deps` (part of `npm test`), fails if
`query-string` stops being the CommonJS 7.x that expo-router requires. Checked in the cloud: `npm ci`,
type check, all tests, lint, Android bundle export. Not checked: signing in on the emulator.

## (Earlier) Fix first: the app crashes after any sign-in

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
