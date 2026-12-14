/**
 * Small wrappers around the browser URL, so pages don't touch window.location directly.
 * (The single-file demo build swaps this module for a hash-based version.)
 */
export function queryParams(): URLSearchParams {
  return new URLSearchParams(window.location.search);
}

export function currentPath(): string {
  return window.location.pathname;
}
