/* Where to go after logging in: the page the user wanted (?next=/cleaners/7/book).
   Only paths inside our own site are accepted. Without this check, a link like
   /login?next=https://evil.example would send a freshly logged-in user to a
   fake copy of the site (an "open redirect"). "//evil.example" also counts as
   another site for the browser, so it is refused too. */
export function safeNext(next: string | null): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) {
    return "/";
  }
  return next;
}
