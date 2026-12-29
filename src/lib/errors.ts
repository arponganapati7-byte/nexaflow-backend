export function errorPayload(requestId: string, code: string, message: string) {
  return { error: { code, message, requestId } };
}
