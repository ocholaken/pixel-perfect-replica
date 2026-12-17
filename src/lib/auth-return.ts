export type AuthReturnLocation = { pathname?: string };

const authReturnPathKey = "sweet-serenity-auth-return-path";
const allowedReturnPaths = ["/account", "/checkout", "/custom"];

function isAllowedReturnPath(path: unknown): path is (typeof allowedReturnPaths)[number] {
  return typeof path === "string" && allowedReturnPaths.includes(path);
}

export function getAuthReturnPath(from?: AuthReturnLocation | null) {
  if (isAllowedReturnPath(from?.pathname)) return from.pathname;
  if (typeof window === "undefined") return "/account";

  try {
    const storedPath = window.localStorage.getItem(authReturnPathKey);
    if (isAllowedReturnPath(storedPath)) return storedPath;
    if (storedPath) window.localStorage.removeItem(authReturnPathKey);
  } catch (error) {
    console.warn("The saved sign-in destination could not be restored.", error);
  }

  return "/account";
}

export function saveAuthReturnPath(path: string) {
  if (!isAllowedReturnPath(path) || typeof window === "undefined") return;

  try {
    window.localStorage.setItem(authReturnPathKey, path);
  } catch (error) {
    console.warn("The sign-in destination could not be saved.", error);
  }
}

export function clearAuthReturnPath() {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.removeItem(authReturnPathKey);
  } catch (error) {
    console.warn("The saved sign-in destination could not be cleared.", error);
  }
}
