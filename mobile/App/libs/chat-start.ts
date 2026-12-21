// Pure helpers for starting a chat: its title, the rule that the first message is sent only
// once, and how a failed send is explained to the user.

const MAX_TITLE_CHARACTERS = 40;

// Same rule as web: the first 40 characters, with an ellipsis when cut. Counted in code points
// so an emoji is never split. Undefined means "no title", and the server default applies.
export function titleFromMessage(message: string): string | undefined {
  const text = message.replace(/\s+/g, ' ').trim();
  if (!text) return undefined;

  const characters = Array.from(text);
  if (characters.length <= MAX_TITLE_CHARACTERS) return text;
  return `${characters.slice(0, MAX_TITLE_CHARACTERS).join('')}...`;
}

// A new chat is opened with the first message in its route. The chat screen can mount more than
// once (re-renders, Fast Refresh, navigation), and sending twice would save the message twice,
// so the claim lives at module level rather than in component state.
const claimedFirstMessages = new Set<string>();

export function claimFirstMessage(chatId: string): boolean {
  if (claimedFirstMessages.has(chatId)) return false;
  claimedFirstMessages.add(chatId);
  return true;
}

export function releaseFirstMessage(chatId: string): void {
  claimedFirstMessages.delete(chatId);
}

export interface SendFailure {
  message: string;
  canRetry: boolean;
}

interface ServerErrorLike {
  message?: string;
  statusCode?: number;
  errors?: { message?: string; extensions?: { code?: string } }[];
}

// Apollo 4 reports an answer from the server as an error carrying `errors`; anything else
// that reaches us (fetch rejecting, timeouts) never got an answer, so it is a connection problem.
export function describeSendFailure(error: unknown): SendFailure {
  const serverError = error as ServerErrorLike | null;
  const serverAnswer = Array.isArray(serverError?.errors) ? serverError?.errors : undefined;

  if (serverAnswer) {
    const first = serverAnswer[0];
    if (first?.message === 'Chat not found') {
      return { message: 'This chat no longer exists.', canRetry: false };
    }
    // An unexpected server failure carries internal wording that is no use to the user.
    if (first?.extensions?.code === 'INTERNAL_SERVER_ERROR') {
      return { message: 'The server had a problem. Please try again.', canRetry: true };
    }
    return { message: first?.message || 'The reply could not be created.', canRetry: true };
  }

  // The server answered with an HTTP error (rate limit, gateway, outage): not a lost connection.
  if (typeof serverError?.statusCode === 'number') {
    return { message: 'The server could not handle that. Please try again.', canRetry: true };
  }

  if (error instanceof Error) {
    return { message: 'No connection. Check your internet and try again.', canRetry: true };
  }
  return { message: 'Something went wrong. Please try again.', canRetry: true };
}

// Why a chat could not be opened (as opposed to why a message could not be sent). Server wording
// is never shown here; only "no longer exists" is recognised, everything else is a fixed sentence.
export function describeLoadFailure(error: unknown): SendFailure {
  const serverError = error as ServerErrorLike | null;
  const serverAnswer = Array.isArray(serverError?.errors) ? serverError?.errors : undefined;

  if (serverAnswer) {
    if (serverAnswer[0]?.message === 'Chat not found') {
      return { message: 'This chat no longer exists.', canRetry: false };
    }
    return { message: 'This chat could not be opened. Please try again.', canRetry: true };
  }
  if (typeof serverError?.statusCode === 'number') {
    return { message: 'This chat could not be opened. Please try again.', canRetry: true };
  }
  return { message: 'No connection. Check your internet and try again.', canRetry: true };
}

// What the server stores as the text of a message: the typed text, or a marker when only a file
// was sent (backend sendMessageWithResponse, "Save User Message").
export function savedContentFor(text: string, fileName?: string | null): string {
  return text || `[Attached: ${fileName ?? ''}]`;
}

interface StoredMessage {
  id: string;
  role: string;
  content: string;
}

// A send can fail on the phone after the server has already saved the message and its reply,
// for example when the connection drops while the reply travels back. Before Retry sends the
// message again, the fresh history is checked for that exchange: a user message with the same
// text that was not there before the send, directly followed by a reply that is also new. Only
// a complete exchange counts, so a message that was saved without a reply is still sent again.
export function findSavedExchange<T extends StoredMessage>(
  history: readonly T[],
  knownIds: ReadonlySet<string>,
  sentContent: string
): { userMessage: T; aiMessage: T } | null {
  const wanted = sentContent.trim();
  for (let index = history.length - 2; index >= 0; index -= 1) {
    const candidate = history[index];
    const reply = history[index + 1];
    if (
      candidate.role === 'user' &&
      !knownIds.has(candidate.id) &&
      candidate.content.trim() === wanted &&
      reply.role === 'assistant' &&
      !knownIds.has(reply.id)
    ) {
      return { userMessage: candidate, aiMessage: reply };
    }
  }
  return null;
}

// A message shown while it is still on its way has a temporary id and nothing on the server
// to copy or delete yet.
export function isPendingMessage(id: string): boolean {
  return id.startsWith('temp-');
}
