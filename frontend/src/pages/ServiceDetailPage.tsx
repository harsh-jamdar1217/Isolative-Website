import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Check, ChevronRight, Copy, Phone } from 'lucide-react';
import { useSite } from '../data/site';
import { services, useCatalog } from '../data/catalog';
import { CatalogStatus } from '../components/CatalogStatus';
import { NotFoundPage } from './InformationPages';

export function ServiceDetailPage() {
  const { id } = useParams();
  const { SERVICES_LIST, SITE_CONFIG: { contact }, PAGE_IMAGES } = useSite();
  const { items, status } = useCatalog(services, SERVICES_LIST);
  const item = items.find(row => row.id === id);
  if (status !== 'ready') return <section className="wrap py-20">
    <h1 className="text-3xl font-bold">Service details</h1>
    <CatalogStatus status={status} label="service details" retry={services.refresh}/>
    <Link className="text-link" to="/contact">Contact our team <ArrowRight size={17}/></Link>
  </section>;
  if (!item) return <NotFoundPage/>;

  const related = items.filter(row => row.category === item.category && row.id !== id).slice(0,3);
  const photo = item.imageUrl || {
    transformer: '/assets/images/transformer_testing_feature_1791359094285.webp',
    protection: PAGE_IMAGES.calibrationSafetyBg,
    switchgear: PAGE_IMAGES.servicesHeroSubstation,
    solar: PAGE_IMAGES.solarField,
    advanced: PAGE_IMAGES.equipmentHeroSubstation,
    motors: PAGE_IMAGES.equipmentHeroSubstation,
    generators: PAGE_IMAGES.heroSubstationImg,
    cables: PAGE_IMAGES.industriesHeroPanoramic,
    oil: '/assets/images/transformer_testing_feature_1791359094285.webp',
  }[item.category];

  return <>
    <section className="page-banner detail-banner">
      <img src={photo} alt={item.imageUrl ? item.imageAlt : ''} fetchPriority="high"/>
      <div className="wrap">
        <nav aria-label="Breadcrumb">
          <Link to="/">Home</Link><ChevronRight size={14}/>
          <Link to="/services">Services</Link><ChevronRight size={14}/>
          <Link to={'/services?category='+item.category}>{item.categoryLabel}</Link>
        </nav>
        <h1>{item.title}</h1>
        <p>{item.shortDescription}</p>
      </div>
    </section>
    <div className="wrap service-layout">
      <article>
        <p className="eyebrow">Engineering overview</p>
        <h2>What we test</h2>
        <p>{item.detailedOverview}</p>
        <p>{item.importance}</p>
        {item.keyActivities.length > 0 && <>
          <h2>Typical scope of work</h2>
          <ul>{item.keyActivities.map((activity,i) =>
            <li key={i}><Check size={19} aria-hidden="true"/>{activity}</li>)}</ul>
        </>}
      </article>
      <aside aria-label="Request a quotation">
        <h2>Discuss your site</h2>
        <p>Include the site location, equipment ratings and preferred testing dates in your request.</p>
        <Link className="action action-orange" to={'/contact?service='+encodeURIComponent(item.title)}>
          Request a quote <ArrowUpRight size={18}/>
        </Link>
        <a className="phone-link" href={'tel:'+contact.phonePrimary.replace(/\s/g,'')}><Phone size={17}/>{contact.phonePrimary}</a>
        <CopyServiceLink key={item.id} id={item.id}/>
      </aside>
    </div>
    {related.length > 0 && <section className="related-tests">
      <div className="wrap">
        <h2>Related services</h2>
        {related.map(row => <Link key={row.id} to={'/services/'+row.id}>{row.title}<ArrowRight size={19}/></Link>)}
      </div>
    </section>}
  </>;
}

function CopyServiceLink({ id }: { id: string }) {
  const [feedback, report] = useState('');
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(location.origin + '/services/' + id);
      report('Link copied');
    } catch {
      report('Copy the address from your browser.');
    }
  }
  return <>
    <button type="button" className="text-link" onClick={copyLink}><Copy size={16}/>Copy service link</button>
    <span role="status">{feedback}</span>
  </>;
}
