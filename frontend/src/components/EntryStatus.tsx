import { Link } from 'react-router-dom';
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
        : <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <p>{{
            projects: 'Contact our team for project references relevant to your installation.',
            equipment: 'Ask our team about instrument availability for your test and voltage rating.',
            industries: 'Tell us about your facility so we can recommend the right tests.',
          }[section]}</p>
          <Link className="text-link" to="/services">Browse services</Link>
          <Link className="text-link" to="/contact">Contact us</Link>
        </div>}
    </div>
  );
}
