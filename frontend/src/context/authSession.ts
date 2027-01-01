export interface CurrentUser {
  id: string;
  username: string;
  email: string;
  createdAt: string;
}

/** Body of POST /session. The status is always 200; user is null for a visitor. */
interface SessionResponse {
  user: { id: number; username: string; email: string; created_at: string } | null;
  // Another tab has just renewed the session: ask again.
  retry: boolean;
}

const RETRY_DELAY_MS = 300;

// A refresh token works only once, so concurrent callers must share one request.
let pendingRefresh: Promise<boolean> | null = null;

/** Renews the session cookies. Resolves to false if the session is over. */
export function refreshSession(): Promise<boolean> {
  if (!pendingRefresh) {
    pendingRefresh = fetch('/api/auth/refresh', { method: 'POST', credentials: 'include' })
      .then((res) => res.ok)
      .catch(() => false)
      .finally(() => {
        pendingRefresh = null;
      });
  }
  return pendingRefresh;
}

async function requestSession(): Promise<SessionResponse> {
  const res = await fetch('/api/auth/session', { method: 'POST', credentials: 'include' });
  if (!res.ok) throw new Error('Session unavailable');
  return res.json();
}

/**
 * Returns the signed-in user, or null for a visitor.
 * Uses /session because /me answers 401 to visitors, which Chrome logs as an error.
 */
export async function fetchCurrentUser(): Promise<CurrentUser | null> {
  try {
    let session = await requestSession();
    if (session.retry) {
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
      session = await requestSession();
    }
    const { user } = session;
    return user && { id: String(user.id), username: user.username, email: user.email, createdAt: user.created_at };
  } catch {
    return null;
  }
}

/** Signs the user out. */
export async function logout(): Promise<void> {
  await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
}
