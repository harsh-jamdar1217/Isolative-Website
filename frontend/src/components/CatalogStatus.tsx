export function CatalogStatus({ status, label, retry }: {
  status: 'loading' | 'ready' | 'error';
  label: string;
  retry: () => void;
}) {
  if (status === 'ready') return null;
  return <p role="status" className="my-4 text-sm text-slate-700">
    {status === 'loading' ? 'Loading ' + label + '…' : <>
      We couldn’t load {label}.{' '}
      <button type="button" className="font-semibold underline" onClick={retry}>Try again</button>
    </>}
  </p>;
}
