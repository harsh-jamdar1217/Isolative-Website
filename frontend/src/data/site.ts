import { useSyncExternalStore } from 'react';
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

declare const __CATALOG__: {url:string; key:string} | null;
const {contact,tagline} = defaults.SITE_CONFIG;
export const originalProfile = {
  company:contact.company, tagline, address:contact.addressLines.join('\n'), phone:contact.phonePrimary,
  alternate:contact.phoneSecondary, whatsapp:contact.whatsappDisplay, email:contact.emailPrimary,
  hr_email:contact.emailHr, other_email:contact.emailSecondary, maps:contact.mapsUrl, linkedin:contact.linkedInUrl,
  introduction:'Testing and diagnostics for transformers, switchgear and protection systems across India.',
};
export type Profile = typeof originalProfile;
function applyProfile(p:Profile) {
  return {...defaults,introduction:p.introduction,SITE_CONFIG:{
    ...defaults.SITE_CONFIG,companyName:p.company,tagline:p.tagline,
    contact:{...contact,company:p.company,addressLines:p.address.split('\n'),fullAddress:p.address.replaceAll('\n', ' '),
      phonePrimary:p.phone,phoneSecondary:p.alternate,whatsappNumber:p.whatsapp.replace(/\D/g,''),whatsappDisplay:p.whatsapp,
      emailPrimary:p.email,emailSecondary:p.other_email,emailHr:p.hr_email,emails:[p.email,p.other_email,p.hr_email].filter(Boolean),
      mapsUrl:p.maps,linkedInUrl:p.linkedin}
  }};
}
let site=applyProfile(originalProfile);
const listeners=new Set<()=>void>();
let pending=false;
async function refreshProfile() {
  if(!__CATALOG__ || document.hidden || pending) return;
  pending=true;
  try {
    const r=await fetch(__CATALOG__.url+'/rest/v1/company_profile?id=eq.main&limit=1',{
      headers:{apikey:__CATALOG__.key},cache:'no-store',redirect:'error',credentials:'omit',signal:AbortSignal.timeout(10000)
    });
    if(!r.ok)return;
    const [row]=await r.json();
    if(!row || !Object.keys(originalProfile).every(key=>typeof row[key]==='string'))return;
    if(!/^https:\/\/(maps\.app\.goo\.gl\/|www\.google\.com\/maps\/|maps\.google\.com\/)/.test(row.maps) ||
       !/^https:\/\/(www\.)?linkedin\.com\/company\//.test(row.linkedin) ||
       ![row.email,row.hr_email,row.other_email].every(v=>!v || /^[\w.%+-]+@[\w.-]+\.[a-z]+$/i.test(v)))return;
    site=applyProfile(row);
    listeners.forEach(notify=>notify());
  } catch { /* Retain the last available company details during an outage. */ }
  finally {pending=false;}
}
function subscribe(notify:()=>void) {
  if (!__CATALOG__ || import.meta.env.VITE_STAFF_PORTAL !== 'true' || /^\/admin\/?$/.test(location.pathname))
    return ()=>{};
  listeners.add(notify);
  if(listeners.size===1){
    void refreshProfile();
    document.addEventListener('visibilitychange',refreshProfile);
    window.addEventListener('online',refreshProfile);
  }
  return ()=>{
    listeners.delete(notify);
    if(!listeners.size){
      document.removeEventListener('visibilitychange',refreshProfile);
      window.removeEventListener('online',refreshProfile);
    }
  };
}
export function useSite() {
  return useSyncExternalStore(subscribe,()=>site);
}
