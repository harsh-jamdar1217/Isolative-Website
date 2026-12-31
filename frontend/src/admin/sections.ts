import {
  BriefcaseBusiness, Building2, ClipboardCheck, FileText, Images, Inbox, Users, Workflow,
} from 'lucide-react';
import type { Access } from './api';
import { managed } from '../data/entries';

const inboxes = [
  { key: 'enquiry', name: 'Enquiries', role: 'sales', icon: Inbox },
  { key: 'quote', name: 'Quotations', role: 'sales', icon: FileText },
  { key: 'application', name: 'Applications', role: 'hr', icon: Users },
] as const;

const collections = [
  { key: 'services', name: 'Services', icon: Workflow, table: 'services' },
  { key: 'job_openings', name: 'Job openings', icon: BriefcaseBusiness, table: 'job_openings' },
  { key: 'website', name: 'Website library', icon: Images, table: 'site_entries' },
] as const;
const review = { key: 'review', name: 'Publication review', icon: ClipboardCheck } as const;
const profile = { key: 'company_profile', name: 'Company details', icon: Building2 } as const;

export function visibleSections(access: Access) {
  const work = inboxes.filter(item => access[item.role]);
  const content = collections.filter(item => access.editor && (managed || item.key !== 'website'));
  return { work, content, website: access.editor ? [review, ...content, profile] : [] };
}

export type InboxKind = typeof inboxes[number]['key'];
export type Section = InboxKind | typeof collections[number]['key'] | 'company_profile' | 'review' | 'overview';
export type Destination = { key: Section; newOnly?: boolean; reference?: string };
