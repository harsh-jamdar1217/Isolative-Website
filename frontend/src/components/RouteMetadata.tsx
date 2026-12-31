import { pageSchema } from '../data/metadata';
import { showDirectory, useSite } from '../data/site';
import { useEffect } from 'react';
import { services, useCatalog } from '../data/catalog';
import { useLocation } from 'react-router-dom';


export function RouteMetadata() {
  const { pathname } = useLocation();
  const site = useSite();
  const { SEO, SERVICES_LIST, SITE_CONFIG } = site;
  const visible = showDirectory(pathname.replace(/\/+$/, ''), site);
  const { items, status } = useCatalog(services, SERVICES_LIST);
  const slug = pathname.match(/^\/services\/([a-z0-9-]+)\/?$/)?.[1];
  const service = items.find(row => row.id === slug);
  useEffect(() => {
    const path = pathname.replace(/\/+$/, '').toLowerCase() || '/';
    const key = slug && status !== 'ready' ? '/services'
      : Object.hasOwn(SEO, path) ? path as keyof typeof SEO : '/404';
    const { title, description } = service
      ? { title: service.title, description: service.shortDescription || service.title }
      : SEO[key];
    document.title = title + ' | Isolative Electricals';
    const origin = import.meta.env.VITE_SITE_URL?.trim().replace(/\/$/, '') || '';
    const route = service ? path : key;
    const canonical = new URL(route, origin || location.origin).href;
    const schema = document.getElementById('page-schema');
    if (schema) schema.textContent = origin && visible && route !== '/404'
      ? JSON.stringify(pageSchema(origin, route, title, description, SITE_CONFIG.companyName)) : '{}';
    const values = {
      description, 'og:description': description, 'twitter:description': description,
      'og:title': document.title, 'twitter:title': document.title, 'og:url': canonical,
      robots: !origin || !visible || (!service && key === '/404') ? 'noindex, nofollow' : 'index, follow',
    };
    for (const [name, content] of Object.entries(values)) {
      document.querySelector(`meta[name="${name}"],meta[property="${name}"]`)?.setAttribute('content', content);
    }
    document.querySelector('link[rel="canonical"]')?.setAttribute('href', canonical);
  }, [pathname, visible, SEO, service, slug, status, SITE_CONFIG.companyName]);
  useEffect(() => {
    document.querySelector<HTMLElement>('#main-content')?.focus({ preventScroll: true });
  }, [pathname]);
  return null;
}
