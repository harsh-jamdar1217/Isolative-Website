import { useState } from 'react';
import { publicationError } from '../data/publication.js';

export function usePublicationFilter(rows?: { published?: boolean }[]) {
  const [status, choose] = useState('all');
  const issues = new Map(rows?.map(row => [row, publicationError(row)]));
  const review = [...issues.values()].filter(Boolean).length;
  const matches = (row: { published?: boolean }) => status === 'review'
    ? Boolean(issues.get(row))
    : status === 'all' || Boolean(row.published) === (status === 'published');
  const published = rows?.filter(row => row.published).length ?? 0;
  const control = (
    <select aria-label="Publication status" value={status} onChange={e => choose(e.target.value)}>
      <option value="all">All ({rows?.length ?? 0})</option>
      <option value="draft">Draft ({(rows?.length ?? 0) - published})</option>
      <option value="published">Published ({published})</option>
      <option value="review">Needs review ({review})</option>
    </select>
  );
  return { control, matches, issues, clear: () => choose('all') };
}
