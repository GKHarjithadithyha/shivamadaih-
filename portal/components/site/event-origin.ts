const FROM = "event-from";

/** Remembers the page a visitor opens an event from, so "Back" can return to the same place. */
export function rememberOrigin() {
  try {
    sessionStorage.setItem(FROM, location.pathname);
  } catch {
    // Storage is blocked: "Back" then opens the list from its top.
  }
}

export function cameFrom(path: string) {
  try {
    return sessionStorage.getItem(FROM) === path;
  } catch {
    return false;
  }
}
