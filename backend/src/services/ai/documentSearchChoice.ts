// Decides whether a chat message searches the person's knowledge documents.
// useDocuments === false means the person switched every document off, so nothing is searched.
// Left out (older clients), it keeps the earlier behaviour: the chosen documents, or all of them.
export function shouldSearchDocuments(input: {
  useDocuments?: boolean | null;
  hasFileAttachment: boolean;
  message: string;
}): boolean {
  if (input.useDocuments === false) return false;
  if (input.hasFileAttachment) return false;
  return input.message.length > 5;
}
