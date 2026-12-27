import { useSite } from '../data/site';
import { Link, useLocation } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

interface PageHeaderProps {
  title: string;
  subtitle: string;
  breadcrumbCurrent: string;
  kicker?: string;
  backgroundImage?: string;
}

export function PageHeader({title, subtitle, breadcrumbCurrent, kicker, backgroundImage}: PageHeaderProps) {
  const {PAGE_TEXT: { PageHeader: copy }, banners} = useSite();
  const entry=banners[useLocation().pathname.split('/')[1]];
  if(entry) {
    title=entry.title;
    subtitle=entry.subtitle;
    kicker=entry.kicker;
    backgroundImage=entry.image||backgroundImage;
  }
  return <section className="page-banner">
    {backgroundImage && <img src={backgroundImage} alt="" fetchPriority="high"/>}
    <div className="wrap">
      <nav aria-label={copy.Breadcrumb}>
        <Link to="/">{copy.Home}</Link><ChevronRight size={14}/><span aria-current="page">{breadcrumbCurrent}</span>
      </nav>
      {kicker && <p className="eyebrow">{kicker}</p>}
      <h1>{title}</h1>
      <p>{subtitle}</p>
    </div>
  </section>;
}
