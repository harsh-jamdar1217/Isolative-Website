import {apiCredentials, samples} from './staging';
import {imageSource} from './entries';
import { useSyncExternalStore } from 'react';
import type { CareerOpening, ServiceItem, ServiceCategoryKey } from './companyData';

declare const __CATALOG__: {url: string; key: string} | null;
export const cloud = __CATALOG__ !== null && !samples;

type Row = Record<string, unknown>;
function field(row: Row, name: string) {
  const value = row[name];
  if (typeof value !== 'string' || /[\r\n]/.test(value) && ['title', 'position'].includes(name))
    throw new Error('Invalid catalog text');
  return value;
}
function list(row: Row, name: string): string[] {
  const value = row[name];
  if (!Array.isArray(value) || value.some(item => typeof item !== 'string')) throw new Error('Invalid catalog list');
  return value;
}

function service(row: Row): ServiceItem {
  const category = field(row, 'category') as ServiceCategoryKey;
  if (!['transformer', 'protection', 'switchgear', 'motors', 'generators', 'cables', 'oil', 'advanced', 'solar'].includes(category))
    throw new Error('Invalid category');
  const image = field(row, 'image_url');
  return {
    id: field(row,'id'), title: field(row,'title'), number: field(row,'number'), category,
    categoryLabel: field(row,'category_label'), iconName: field(row,'icon_name'),
    shortDescription: field(row,'short_description'), detailedOverview: field(row,'detailed_overview'),
    importance: field(row,'importance'), keyActivities: list(row,'key_activities'),
    imageAlt: field(row,'image_alt'),
    imageUrl: imageSource(image),
  };
}
function opening(row: Row): CareerOpening {
  return {
    id: field(row,'id'), position: field(row,'position'), experience: field(row,'experience'),
    location: field(row,'location'), employmentType: field(row,'employment_type'),
    shortDescription: field(row,'short_description'), keyResponsibilities: list(row,'key_responsibilities'),
  };
}

type State<T> = { status: 'loading' | 'ready' | 'error'; items: T[] };
function resource<T>(table: string, columns: string, decode: (row: Row) => T) {
  let state: State<T> = { status: 'loading', items: [] };
  const listeners = new Set<() => void>();
  let pending = false;
  const snapshot = () => state;

  async function refresh() {
    if (!__CATALOG__ || pending || document.hidden) return;
    pending = true;
    try {
      const url = new URL('/rest/v1/' + table, __CATALOG__.url || location.origin);
      url.searchParams.set('select', 'published,' + columns);
      url.searchParams.set('published', 'eq.true');
      url.searchParams.set('order', 'display_order.asc,id.asc');
      const response = await fetch(url, {
        headers: { apikey: __CATALOG__.key }, credentials: apiCredentials,
        redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) throw new Error('Catalog unavailable');
      const rows = await response.json();
      if (!Array.isArray(rows)) throw new Error('Invalid catalog');
      state = { status: 'ready', items: rows.filter(row => row?.published === true).map(decode) };
    } catch {
      // Never reintroduce static records or closed roles after a failed cloud read.
      state = { status: 'error', items: [] };
    } finally {
      pending = false;
      listeners.forEach(notify => notify());
    }
  }

  function subscribe(notify: () => void) {
    if (!cloud) return () => {};
    listeners.add(notify);
    if (listeners.size === 1) {
      void refresh();
      document.addEventListener('visibilitychange', refresh);
      window.addEventListener('online', refresh);
    }
    return () => {
      listeners.delete(notify);
      if (!listeners.size) {
        document.removeEventListener('visibilitychange', refresh);
        window.removeEventListener('online', refresh);
        state = { status: 'loading', items: [] };
      }
    };
  }
  return { subscribe, snapshot, refresh };
}

export const services = resource('services',
  'id,title,number,category,category_label,icon_name,short_description,detailed_overview,importance,key_activities,image_alt,image_url', service);
export const openings = resource('job_openings',
  'id,position,experience,location,employment_type,short_description,key_responsibilities', opening);

export function useCatalog<T>(source: ReturnType<typeof resource<T>>, local: T[]): State<T> {
  const state = useSyncExternalStore(source.subscribe, source.snapshot);
  return cloud ? state : { status: 'ready', items: local };
}
