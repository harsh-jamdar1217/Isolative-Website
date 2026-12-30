// Replaced with false for every build, including builds using --mode staging.
declare const __TEST_FORMS__: boolean;
declare const __CATALOG__: unknown;
export const connected = Boolean(__CATALOG__);
export const rehearsing = __TEST_FORMS__;
// Explicit staging links override the last catalog selected in this tab.
if (rehearsing && connected) {
  const url = new URL(location.href);
  const catalog = url.searchParams.get('catalog');
  if (catalog === 'published' || catalog === 'samples') {
    sessionStorage.setItem('ie-catalog', catalog);
    url.searchParams.delete('catalog');
    history.replaceState(history.state, '', url);
  }
}
export const samples = rehearsing && !/^\/admin\/?$/.test(location.pathname) &&
  (!connected || sessionStorage.getItem('ie-catalog') !== 'published');

export function switchCatalog() {
  sessionStorage.setItem('ie-catalog', samples ? 'published' : 'samples');
  location.reload();
}
