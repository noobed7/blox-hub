/** GET JSON from the WordPress REST API, waiting and retrying when the site is busy (429) or failing (5xx). */

const MAX_WAIT_MS = 120_000;

/** Delay before the next attempt: the server's Retry-After (seconds) if given, else a growing backoff. */
export const retryWaitMs = (attempt, retryAfter, baseMs = 5000) => {
  const seconds = Number(retryAfter);
  const wait = retryAfter && Number.isFinite(seconds) ? seconds * 1000 : baseMs * 2 ** (attempt - 1);
  return Math.min(Math.max(wait, 0), MAX_WAIT_MS);
};

export const fetchWpJson = async (url, { tries = 6, baseMs = 5000, fetchImpl = fetch, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) => {
  for (let attempt = 1; ; attempt++) {
    let res = null;
    let failure;
    try {
      res = await fetchImpl(url, { headers: { accept: "application/json" } });
      if (res.ok) return { data: await res.json(), headers: res.headers };
      failure = `${res.status}`;
    } catch (err) {
      failure = err.message;
    }
    const retryable = !res || res.ok || res.status === 429 || res.status >= 500;
    if (!retryable || attempt >= tries) throw new Error(`GET ${url} -> ${failure}`);
    const wait = retryWaitMs(attempt, res?.headers.get("retry-after"), baseMs);
    console.log(`  the site answered ${failure}; waiting ${Math.round(wait / 1000)}s before trying again`);
    await sleep(wait);
  }
};
