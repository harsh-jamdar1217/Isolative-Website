import { useState } from 'react';

export function usePublicationFilter(rows?: { published?: boolean }[]) {
  const [status, choose] = useState('all');
  const matches = (row: { published?: boolean }) =>
    status === 'all' || Boolean(row.published) === (status === 'published');
  const published = rows?.filter(row => row.published).length ?? 0;
  const control = (
    <select aria-label="Publication status" value={status} onChange={e => choose(e.target.value)}>
      <option value="all">All ({rows?.length ?? 0})</option>
      <option value="draft">Draft ({(rows?.length ?? 0) - published})</option>
      <option value="published">Published ({published})</option>
    </select>
  );
  return { control, matches, clear: () => choose('all') };
}
