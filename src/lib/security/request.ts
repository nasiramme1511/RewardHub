/**
 * Shared security checks for browser-based API mutations.
 *
 * These checks complement authentication, authorization,
 * and SameSite cookie protection. They do not replace them.
 */

export function hasValidOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");

  if (!origin) {
    return false;
  }

  try {
    const requestUrl = new URL(request.url);
    const originUrl = new URL(origin);

    return originUrl.origin === requestUrl.origin;
  } catch {
    return false;
  }
}

export function hasJsonContentType(request: Request): boolean {
  const contentType = request.headers.get("content-type");

  if (!contentType) {
    return false;
  }

  return contentType.split(";")[0].trim().toLowerCase() === "application/json";
}
