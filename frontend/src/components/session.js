// Shared login-session checks (used by ProtectedRoute and the Navbar).

// 1 Hour = 60 minutes * 60 seconds * 1000 milliseconds = 3,600,000
export const ONE_HOUR = 3600000;

export function isJwtExpired(token) {
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    if (!payload.exp) return true;
    return payload.exp * 1000 <= Date.now();
  } catch {
    return true;
  }
}

// True when the 1-hour stopwatch that starts at login has run out
export function isStopwatchExpired() {
  const loginTimestamp = localStorage.getItem('loginTimestamp');
  return Boolean(loginTimestamp && Date.now() - parseInt(loginTimestamp, 10) > ONE_HOUR);
}

// True when there is a token that is still valid on both checks
export function hasLiveSession() {
  const token = localStorage.getItem('token');
  return Boolean(token && !isJwtExpired(token) && !isStopwatchExpired());
}
