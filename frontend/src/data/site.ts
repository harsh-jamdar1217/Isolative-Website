import seed from './site.json';
import type { CategoryIntroData, ClientItem, EquipmentItem, ProjectItem, PublicProjectCategoryTab, ServiceCategoryKey, ServiceItem } from './companyData';

type Catalog = {
  CATEGORY_INTRO_CONFIG: Record<PublicProjectCategoryTab, CategoryIntroData>;
  CLIENTS_LIST: ClientItem[];
  EQUIPMENT_LIST: EquipmentItem[];
  PROJECTS_LIST: ProjectItem[];
  SERVICES_LIST: ServiceItem[];
  FILTER_TABS: { id: ServiceCategoryKey | 'all'; label: string; shortLabel: string }[];
};
export type Site = Omit<typeof seed, keyof Catalog> & Catalog;
export const defaults = seed as Site;

export function useSite(): Site {
  return defaults;
}
