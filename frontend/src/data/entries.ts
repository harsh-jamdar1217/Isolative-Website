import {apiCredentials, samples} from './staging';
import type { ClientItem, EquipmentItem, IndustryItem, ProjectCategoryKey, ProjectItem } from './companyData';
declare const __CATALOG__: { url: string; key: string } | null;
export const managed = Boolean(!samples && __CATALOG__ && import.meta.env.VITE_MANAGED_CONTENT === 'true');
export const bucket = 'ie-public-media';
const publicPath = (__CATALOG__?.url || '') + '/storage/v1/object/public/' + bucket + '/';
export function imageSource(path: string) {
  if (/^\/assets\/(images|aistudio)\/[\w.-]+\.(webp|jpeg|jpg|png)$/.test(path)) return path;
  return managed && /^media\/[a-f0-9-]{36}\.webp$/.test(path) ? publicPath + path : '';
}
export type Kind = 'project' | 'equipment' | 'client' | 'industry' | 'banner';
export interface Entry {
  kind: Kind;
  id: string;
  title: string;
  image_path: string;
  image_alt: string;
  display_order: number;
  revision?: number;
  published: boolean;
  data: Record<string, string | string[] | number>;
}
type Banner = { title: string; subtitle: string; kicker: string; image: string };
export function decodeEntries(rows: Entry[]) {
  const projects: ProjectItem[] = [],
    equipment: EquipmentItem[] = [],
    clients: ClientItem[] = [],
    industries: IndustryItem[] = [];
  const banners: Record<string, Banner> = {};
  for (const row of rows) {
    if (row?.published !== true) continue;
    const { id, title, data, kind, image_alt: imageAlt } = row;
    if (!/^[a-z0-9-]{1,100}$/.test(id) || typeof title !== 'string' || typeof imageAlt !== 'string' || !data) {
      continue;
    }
    const image = imageSource(row.image_path);
    const str = (key: string) => typeof data[key] === 'string' ? data[key] : '';
    const list = (key: string) => Array.isArray(data[key]) ? data[key].filter((x) => typeof x === 'string') : [];
    switch (kind) {
      case 'project': {
        const category = str('category') as Exclude<ProjectCategoryKey, 'sugar'>;
        projects.push({
          id,
          projectName: title,
          category,
          categoryLabel: str('categoryLabel'),
          filterCategories: ['all', category],
          location: str('location'),
          capacity: str('capacity'),
          capacityMw: Number(data.capacityMw) || 0,
          voltageLevel: str('voltageLevel'),
          capacityOrVoltage: str('capacityOrVoltage'),
          client: str('client'),
          associatedCompany: str('associatedCompany'),
          scopeOfWork: str('scopeOfWork'),
          availableDetails: str('availableDetails'),
          imageUrl: image,
          imageAlt,
        });
        break;
      }
      case 'equipment':
        if (image) {
          equipment.push({
            id,
            name: title,
            number: str('number'),
            fullForm: str('fullForm'),
            group: str('group'),
            manufacturer: str('manufacturer'),
            category: str('category'),
            shortPurpose: str('shortPurpose'),
            detailedUsage: str('detailedUsage'),
            technicalNotes: str('technicalNotes'),
            applications: list('applications'),
            supportedTests: list('supportedTests'),
            imageUrl: image,
            imageAlt,
          });
        }
        break;
      case 'client':
        clients.push({
          id,
          name: title,
          subtitle: str('subtitle'),
          sector: str('sector') as ClientItem['sector'],
          sectorLabel: str('sectorLabel'),
          logoUrl: image,
        });
        break;
      case 'industry':
        if (image) {
          industries.push({
            id,
            name: title,
            number: str('number'),
            tagline: str('tagline'),
            description: str('description'),
            image,
            imageAlt,
            voltageLevels: str('voltageLevels'),
            capabilities: list('capabilities'),
            equipmentTested: list('equipmentTested'),
            featuredProjects: str('featuredProjects'),
          });
        }
        break;
      case 'banner':
        banners[id] = { title, subtitle: str('subtitle'), kicker: str('kicker'), image };
    }
  }
  return {
    PROJECTS_LIST: projects,
    EQUIPMENT_LIST: equipment,
    CLIENTS_LIST: clients,
    INDUSTRIES_LIST: industries,
    banners,
  };
}

export async function publishedEntries() {
  if (!__CATALOG__) throw new Error('Catalog unavailable');
  const rows: Entry[] = [];
  for (let offset = 0;; offset += 200) {
    const r = await fetch(
      __CATALOG__.url +
        '/rest/v1/site_entries?published=eq.true&order=display_order.asc,kind.asc,id.asc&limit=200&offset=' +
        offset,
      {
        headers: { apikey: __CATALOG__.key },
        cache: 'no-store',
        redirect: 'error',
        credentials: apiCredentials,
        signal: AbortSignal.timeout(12000),
      },
    );
    if (!r.ok) throw new Error('Content unavailable');
    const batch = await r.json();
    if (!Array.isArray(batch)) throw new Error('Invalid content');
    rows.push(...batch);
    if (batch.length < 200) break;
  }
  return decodeEntries(rows);
}
