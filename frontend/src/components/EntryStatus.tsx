import { refreshEntries, useSite } from '../data/site';
export function EntryStatus({ section }: { section: 'projects' | 'equipment' | 'industries' }) {
  const { entryStatus, PROJECTS_LIST, EQUIPMENT_LIST, INDUSTRIES_LIST } = useSite();
  const records = { projects: PROJECTS_LIST, equipment: EQUIPMENT_LIST, industries: INDUSTRIES_LIST };
  if (entryStatus === 'ready' && records[section].length) return null;
  return (
    <div role='status' className='wrap my-8 text-slate-700'>
      {entryStatus === 'error'
        ? (
          <>
            We couldn’t load the {section} list.{' '}
            <button className='underline' onClick={refreshEntries}>Try again</button>
          </>
        )
        : entryStatus === 'loading'
        ? 'Loading ' + section + '…'
        : 'No ' + section + ' listed at present.'}
    </div>
  );
}
