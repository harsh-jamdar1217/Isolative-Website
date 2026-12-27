// Replaced with false for every build, including builds using --mode staging.
declare const __TEST_FORMS__: boolean;
declare const __CATALOG__: unknown;
export const connected = Boolean(__CATALOG__);
export const rehearsing = __TEST_FORMS__;
export const samples = rehearsing && !/^\/admin\/?$/.test(location.pathname) &&
  (!connected || sessionStorage.getItem('ie-catalog') !== 'published');

export function switchCatalog() {
  sessionStorage.setItem('ie-catalog', samples ? 'published' : 'samples');
  location.reload();
}
