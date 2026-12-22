// Turns a failed call to the face engine into a message a person can act on, without passing
// on internal details. The engine answers 500 "An internal service processing error occurred."
// for any failure, so that case gets practical advice instead.
const GENERIC_ENGINE_TEXT = /internal service processing error/i;

export function faceEngineMessage(error: any, action: "save" | "check" = "save"): string {
  const code = error?.code;
  const status: number | undefined = error?.response?.status;
  const engineText: unknown = error?.response?.data?.error ?? error?.response?.data?.message;

  if (code === "ECONNREFUSED" || code === "ENOTFOUND" || code === "EAI_AGAIN") {
    return "The face engine is not available right now. Try again in a minute.";
  }
  if (code === "ECONNABORTED" || code === "ETIMEDOUT") {
    return "The face engine took too long to answer. It may be starting up, so try again in a minute.";
  }
  if (status === 413) {
    return "The photo is too large. Use a smaller photo.";
  }
  if (status === 401 || status === 403) {
    return "The face engine could not be reached right now. Try again later.";
  }
  // A clear answer from the engine about the photo itself (4xx) is passed on as it is.
  if (
    typeof status === "number" &&
    status >= 400 &&
    status < 500 &&
    typeof engineText === "string" &&
    engineText.trim() &&
    !GENERIC_ENGINE_TEXT.test(engineText)
  ) {
    return engineText.trim();
  }
  return action === "save"
    ? "The face could not be saved. Use a clear, well-lit photo with one face, or try again later."
    : "The face could not be checked. Use a clear, well-lit photo with one face, or try again later.";
}
