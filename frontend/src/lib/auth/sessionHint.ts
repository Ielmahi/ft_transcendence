const KEY = "m3allem.session";

export function hasSessionHint(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return true;
  }
}

export function setSessionHint(active: boolean): void {
  try {
    if (active) localStorage.setItem(KEY, "1");
    else localStorage.removeItem(KEY);
  } catch {
  }
}
