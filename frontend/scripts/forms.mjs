// A site key left in the host settings must never switch a draft build to live processing.
export function checkFormSettings(env) {
  const live = env.VITE_LIVE_FORMS === 'true';
  const key = env.VITE_TURNSTILE_SITE_KEY?.trim();
  if (env.VITE_LIVE_FORMS && !['true', 'false'].includes(env.VITE_LIVE_FORMS)) {
    throw new Error('VITE_LIVE_FORMS must be true or false.');
  }
  if (live !== Boolean(key)) {
    throw new Error('Online forms require both VITE_LIVE_FORMS=true and a Turnstile site key. For email drafts remove the key and disable live forms.');
  }
  if (live && (env.VITE_TEST_FORMS === 'true' || !env.VITE_SUPABASE_URL?.trim())) {
    throw new Error('Online forms require the hosted catalog and test forms disabled.');
  }
}
