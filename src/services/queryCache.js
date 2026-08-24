// Lightweight in-memory cache for the full-collection Firestore reads used
// across this app's service layer (StudentService.list(), FeeService
// .allPayments(), etc).
//
// WHY THIS EXISTS: almost every owner page re-fetches its data from
// scratch on every mount (a plain `useEffect(() => { load(); }, [])`), and
// the owner Dashboard alone fires 8 full-collection reads in parallel every
// time it's opened. None of that was cached anywhere, so simply navigating
// back and forth between pages during normal use/testing (Dashboard ->
// Students -> Fee Management -> back to Dashboard -> ...) re-reads whole
// collections over and over with zero reuse. That's what was quietly
// burning through Firestore's free-tier 50k-reads/day quota in a single
// day even though the project isn't live yet — not a runaway loop or bad
// query, just no caching at all on top of a "recompute everything on every
// visit" pattern repeated on nearly every page.
//
// This cache only smooths out that redundant-navigation cost. It does NOT
// hide real changes: every service method that writes calls invalidate()
// for the same key(s) it reads, and pages that write through a Netlify
// Function (which bypasses the client SDK entirely) call the matching
// service's invalidateCache() export right after a successful call — see
// e.g. src/pages/owner/Admissions.jsx calling StudentService.invalidateCache().

const store = new Map(); // key -> { value: Promise<any>, expiresAt: number }

const DEFAULT_TTL_MS = 45_000; // short enough to still feel "live" on admin screens

/**
 * Wraps a Firestore-reading async function with a short TTL cache, keyed by
 * `key`. A second call with the same key while the first is still in
 * flight (e.g. two components mounting at once and both asking for the
 * same list) shares the same in-flight promise instead of issuing a second
 * read.
 */
export function cached(key, fetcher, ttlMs = DEFAULT_TTL_MS) {
  const hit = store.get(key);
  if (hit && hit.expiresAt > Date.now()) return hit.value;

  const value = Promise.resolve().then(fetcher).catch((err) => {
    store.delete(key); // never cache a failure
    throw err;
  });
  store.set(key, { value, expiresAt: Date.now() + ttlMs });
  return value;
}

/** Drops every cached entry whose key equals `prefix` or starts with `${prefix}:`. */
export function invalidate(prefix) {
  for (const key of store.keys()) {
    if (key === prefix || key.startsWith(`${prefix}:`)) store.delete(key);
  }
}
