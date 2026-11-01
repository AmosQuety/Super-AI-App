import { AppContext } from "../resolvers/types/context";
import { networkOf } from "./networkAddress";
import { createWindowLimiter } from "./requestLimiter";

// The face tools (compare, find in a crowd, verify in a workspace) each send images to the
// biometric engine, which is shared and slow. One allowance per caller covers all three. Signed-in
// users are counted by account; callers with no session are counted by network and held tighter,
// because the first two tools accept them today.
export const SIGNED_IN_FACE_TOOL_LIMIT = 20;
export const ANONYMOUS_FACE_TOOL_LIMIT = 5;
const WINDOW_MS = 60_000;

let signedIn = createWindowLimiter({ limit: SIGNED_IN_FACE_TOOL_LIMIT, windowMs: WINDOW_MS });
let anonymous = createWindowLimiter({ limit: ANONYMOUS_FACE_TOOL_LIMIT, windowMs: WINDOW_MS });

export const FACE_TOOL_LIMIT_MESSAGE = "Too many face requests. Please wait a minute and try again.";

export function faceToolAllowed(context: AppContext): boolean {
  const userId = context.user?.userId;
  const decision = userId
    ? signedIn.allow(`user:${userId}`)
    : anonymous.allow(`network:${networkOf(context.req?.ip)}`);
  return decision.allowed;
}

// For tests.
export function resetFaceToolLimits(): void {
  signedIn = createWindowLimiter({ limit: SIGNED_IN_FACE_TOOL_LIMIT, windowMs: WINDOW_MS });
  anonymous = createWindowLimiter({ limit: ANONYMOUS_FACE_TOOL_LIMIT, windowMs: WINDOW_MS });
}
