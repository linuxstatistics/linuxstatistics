/**
 * Remembers whether the visitor was signed in last time, so placeholders can
 * take the right shape before the account check finishes. Only a yes/no flag;
 * the real check always wins.
 */
const KEY = "ls_auth";

/** True when this browser was signed in last time (the flag `rememberAuth` sets). */
export function hasAuthHint(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function rememberAuth(signedIn: boolean): void {
  try {
    if (signedIn) localStorage.setItem(KEY, "1");
    else localStorage.removeItem(KEY);
    if (signedIn) document.documentElement.dataset.auth = "1";
    else delete document.documentElement.dataset.auth;
  } catch {
    /* storage blocked: placeholders use the signed-out shape */
  }
}
