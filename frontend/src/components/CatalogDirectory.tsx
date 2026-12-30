import { ArrowLeft, ArrowRight, Search, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

export type Category = {
  id: string;
  label: string;
  count: number;
  icon?: LucideIcon;
  image?: string;
  hint?: string;
};

export function useDirectory(groups: Category[]) {
  const [params, setParams] = useSearchParams();
  const categories = groups.filter(group => group.id !== 'all' && group.count > 0);
  const current = categories.find(group => group.id === params.get('category'));
  const query = params.get('q') || '';
  function search(value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set('q', value);
    else next.delete('q');
    setParams(next, { replace: true });
  }
  return { categories, current, query, search, browsing: !current && !query.trim() };
}

type Props = {
  directory: ReturnType<typeof useDirectory>;
  kind: 'service' | 'project' | 'equipment';
  placeholder: string;
  count: number;
  children: ReactNode;
};

export function CatalogDirectory({ directory, kind, placeholder, count, children }: Props) {
  const { categories, current, query, search, browsing } = directory;
  const category = current?.id;
  const previous = useRef(category);
  const heading = useRef<HTMLHeadingElement>(null);
  const plural = kind === 'equipment' ? 'equipment' : kind + 's';
  const title = kind[0].toUpperCase() + kind.slice(1) + ' categories';
  useEffect(() => {
    // Keep the directory in view when opening a group from the bottom of a phone screen.
    if (previous.current !== category) {
      const target = heading.current;
      target?.focus({ preventScroll: true });
      target?.closest('.directory')?.scrollIntoView({ block:'start', behavior:'instant' });
      previous.current = category;
    }
  }, [category]);

  return <div className={'directory directory-' + kind}>
    {!browsing && <Link className="directory-back" to="?"><ArrowLeft size={16}/>All categories</Link>}
    <div className="catalog-head">
      <h2 ref={heading} tabIndex={-1}>{current?.label || (browsing ? title : 'Search results')}</h2>
      <label className="service-search">
        <Search size={18} aria-hidden="true"/>
        <input type="search" aria-label={'Search ' + plural} placeholder={placeholder} maxLength={100}
          value={query} onChange={e => search(e.currentTarget.value)}/>
      </label>
    </div>
    {browsing ? <nav aria-label={title} className="category-grid">
      {categories.map(({ id, label, count, icon: Icon, image, hint }) =>
        <Link key={id} className="category-card" to={'?category=' + encodeURIComponent(id)}>
          {image && <img src={image} alt="" loading="lazy"/>}
          <div className="category-copy">
            {Icon && <span className="category-icon"><Icon size={26} strokeWidth={1.7} aria-hidden="true"/></span>}
            <h3>{label}</h3>
            {hint && <p>{hint}</p>}
            <div><span>{count} {kind === 'equipment' ? (count === 1 ? 'instrument' : 'instruments') : count === 1 ? kind : plural}</span>
              <ArrowRight size={19} aria-hidden="true"/></div>
          </div>
        </Link>)}
    </nav> : <>
      <div className="result-summary">
        <span role="status">{count ? count + (count === 1 ? ' result' : ' results') : 'No matching ' + plural + '. Try another search.'}</span>
        {query && <button type="button" onClick={() => search('')}>Clear filters</button>}
      </div>
      {count > 0 && children}
    </>}
  </div>;
}
