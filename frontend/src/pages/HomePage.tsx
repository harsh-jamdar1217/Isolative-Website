import { ArrowRight, ArrowUpRight, Phone, Factory, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Hero } from '../components/Hero';
import { ClientsSection } from '../components/ClientsSection';
import { useSite } from '../data/site';
import { services, useCatalog } from '../data/catalog';

function CatalogCounts({ serviceCount }: { serviceCount: number }) {
  const { PROJECTS_LIST, EQUIPMENT_LIST, INDUSTRIES_LIST } = useSite();
  const metrics = [
    { value: serviceCount, label: 'Services listed', icon: <>
      <path d="M10 43h28M13 43l8-25 3-14 3 14 8 25M19 13h10l7 4H12l7-4ZM17 23l-10 5h34l-10-5M15 42l15-13m3 13L18 29M21 18l6 5m0-5-6 5"/>
      <path className="signal" d="M12 18v4m24-4v4M7 29v5m34-5v5"/>
    </> },
    { value: PROJECTS_LIST.length, label: 'Projects listed', icon: <>
      <path d="M3 42h42M6 42V9h4v33m28 0V9h4v33M3 10h42M8 9V5m32 4V5M11 20h26M16 11v6m16-6v6M16 20v5m16-5v5M13 42V26h22v16"/>
      <path className="signal" d="M25 29l-4 6h6l-4 5M14 14h4m12 0h4"/>
    </> },
    { value: EQUIPMENT_LIST.length, label: 'Test instruments', icon: <>
      <path d="M4 42h40M8 18h32v21H8zM6 15h36M12 15V7m12 8V4m12 11V7M10 8h4m-4 3h4m8-5h4m-4 3h4m-4 3h4m8-4h4m-4 3h4M13 22v13m4-13v13m14-13v13m4-13v13M4 23v11m40-11v11M12 39v3m24-3v3"/>
      <path className="signal" d="M25 23l-4 6h6l-4 6"/>
    </> },
    { value: INDUSTRIES_LIST.length, label: 'Industry sectors', icon: <Factory size={45} strokeWidth={1} x="1" y="2"/> },
  ].filter(item => item.value > 0);
  if (metrics.length < 2) return null;
  return <section aria-label="Catalog overview" className="credentials">
    <dl className="wrap metrics" data-count={metrics.length}>
      {metrics.map(item => <div key={item.label} className="metric">
        <dt><svg aria-hidden="true" viewBox="0 0 48 48" stroke="currentColor" fill="none" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">{item.icon}</svg>{item.label}</dt>
        <dd>{item.value}</dd>
      </div>)}
    </dl>
  </section>;
}

const capabilities = [
  ['transformer', 'Transformer testing','transformer_testing_feature_1791359094285.webp'],
  ['protection', 'Protection & relays','calibration_safety_bg_1792396951705.webp'],
  ['switchgear', 'Switchgear testing','substation_pss_220kv_1791870045948.webp'],
  ['solar','Solar commissioning','solar_substation_inverter_bay_1791870081073.webp'],
  ['motors','LT & HT motors','industry_manufacturing_1792227958610.webp'],
  ['generators','LT & HT generators','thermal_power_plant_1792395479982.webp'],
  ['cables','LT & HT cables','transmission_grid_india_1792395685133.webp'],
  ['oil','Transformer oil','transformer_testing_feature_1791359094285.webp'],
  ['advanced','Advanced diagnostics','equipment_hero_substation_golden_hour_1792663159734.webp'],
];

export function HomePage() {
  const { SITE_CONFIG: {contact}, PAGE_IMAGES, SERVICES_LIST, EQUIPMENT_LIST } = useSite();
  const {items, status} = useCatalog(services, SERVICES_LIST);
  const featured = capabilities.filter(([category]) => items.some(s => s.category === category)).slice(0,3);
  return <>
    <Hero/>
    <CatalogCounts serviceCount={items.length}/>
    {status === 'ready' && featured.length > 0 && <section className="home-block capabilities">
      <div className="wrap">
        <div className="section-head">
          <div><p className="eyebrow">Our expertise</p><h2>Testing services</h2></div>
          <Link to="/services" className="text-link">View all services <ArrowRight size={18}/></Link>
        </div>
        <div className="cap-grid">
          {featured.map(([id,title,photo]) =>
            <Link key={id} className="cap-link" to={'/services?category='+id}>
              <img loading="lazy" src={'/assets/images/'+photo} alt=""/>
              <h3>{title} <ArrowUpRight/></h3>
            </Link>)}
        </div>
      </div>
    </section>}
    <section className="home-block practice">
      <div className="wrap practice-grid">
        <img src={PAGE_IMAGES.aboutHeroEngineers} loading="lazy" alt="Field engineers reviewing plans at a substation"/>
        <div>
          <p className="eyebrow">About Isolative</p>
          <h2>From site inspection to energisation</h2>
          <p>Based in Khandala, Maharashtra, our engineers test electrical assets for utilities, renewable energy developers and industrial plants.</p>
          <Link className="text-link" to="/about">Meet the company <ArrowRight size={18}/></Link>
          {EQUIPMENT_LIST.length > 0 && <Link className="text-link" to="/equipment">Testing equipment <ArrowRight size={18}/></Link>}
        </div>
      </div>
    </section>
    <WhyChooseUsSection/>
    <ClientsSection/>
    <section className="contact-band">
      <div className="wrap">
        <div><p className="eyebrow">Talk to our team</p><h2>Planning a site test?</h2></div>
        <a className="phone-link" href={'tel:'+contact.phonePrimary.replace(/\s/g,'')}><Phone size={18}/>{contact.phonePrimary}</a>
        <Link to="/contact?request=quote" className="action action-orange">Request a quote <ArrowUpRight size={18}/></Link>
      </div>
    </section>
  </>;
}

function WhyChooseUsSection() {
  const {WHY_CHOOSE_US_DATA} = useSite();
  return <section className="home-block approach">
    <div className="wrap practice-grid">
      <div>
        <p className="eyebrow">How we work</p>
        <h2>Our approach to testing</h2>
        <p>We agree on the test scope, check site conditions and document the results so your team can make commissioning and maintenance decisions.</p>
      </div>
      <div>
        {WHY_CHOOSE_US_DATA.map(item => <details key={item.number}>
          <summary>{item.title}<Plus size={19}/></summary>
          <p>{item.description}</p>
        </details>)}
      </div>
    </div>
  </section>;
}
