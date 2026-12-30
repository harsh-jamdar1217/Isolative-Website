import { useState } from 'react';

// Use the same category keys for filtering, new entries and the public directories.
export function useCategoryFilter<T>(
  rows: T[] | undefined,
  labels: Record<string, string> | undefined,
  key: (row: T) => string,
) {
  const [selected, select] = useState('');
  const counts = new Map<string, number>();
  for (const row of rows ?? []) {
    const id = key(row);
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  const filtered = selected ? rows?.filter(row => key(row) === selected) : rows;
  const control = labels && (
    <select aria-label="Filter by category" value={selected} onChange={e => select(e.target.value)}>
      <option value="">All categories ({rows?.length ?? 0})</option>
      {Object.entries(labels).map(([id, title]) =>
        <option key={id} value={id}>{title} ({counts.get(id) ?? 0})</option>)}
    </select>
  );
  return { selected, filtered, control, clear: () => select('') };
}
