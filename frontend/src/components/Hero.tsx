import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import { useSite } from '../data/site';

export function Hero() {
  const { PAGE_TEXT: {Hero: copy}, PAGE_IMAGES: images, introduction, PROJECTS_LIST, INDUSTRIES_LIST, EQUIPMENT_LIST } = useSite();
  const [index, select] = useState(0);
  const slides = [
    { image: images.fieldEngineer, eyebrow: 'High voltage engineering', line: 'Electrical Testing', end: 'Commissioning',
      text: introduction, path: '/services', link: copy.Explore_Services },
    { image: images.heroSubstationImg, eyebrow: 'Substation services', line: 'Protection Testing', end: 'Diagnostics',
      text: 'From relay injection to trip circuit checks, we verify how protection systems respond before energisation.', path: EQUIPMENT_LIST.length ? '/equipment' : '/services?category=protection',
      link: EQUIPMENT_LIST.length ? 'Our Equipment' : 'Relay testing' },
    { image: images.solarField, eyebrow: 'Renewable energy', line: 'Solar Plants', end: 'Grid Integration',
      text: 'We test inverter transformers, switchyards and grid connections for solar power projects.', path: INDUSTRIES_LIST.length ? '/industries' : '/services?category=solar',
      link: INDUSTRIES_LIST.length ? 'Our Industries' : 'Solar testing' },
  ];
  const slide = slides[index];
  return <section className="feature" aria-roledescription="carousel" aria-label="Engineering capabilities">
    <img className={'feature-photo frame-'+index} key={slide.image} src={slide.image} alt="" fetchPriority="high"/>
    <div className="wrap feature-stage">
      <div className="feature-copy" aria-live="polite" aria-atomic="true">
        <p className="eyebrow">{slide.eyebrow}</p>
        <h1>{slide.line}<br/><span>&amp;</span> {slide.end}</h1>
        <p className="feature-summary">{slide.text}</p>
        <div className="feature-links">
          <Link className="action action-orange" to={slide.path}>{slide.link}<ArrowRight size={19}/></Link>
          <Link className="action action-outline" to={PROJECTS_LIST.length ? "/projects" : "/contact"}>{PROJECTS_LIST.length ? "Our Projects" : "Contact us"}<ArrowUpRight size={18}/></Link>
        </div>
      </div>
      <div className="feature-foot">
        <div className="steps">
          <span>0{index+1}</span>
          {slides.map((item,i) => <button type="button" key={item.image} aria-label={'Show '+item.eyebrow}
            aria-pressed={index===i} onClick={() => select(i)} />)}
          <span>0{slides.length}</span>
        </div>
        <div className="arrows">
          <button aria-label="Previous slide" onClick={() => select((index + slides.length - 1) % slides.length)}><ArrowLeft size={21}/></button>
          <button aria-label="Next slide" onClick={() => select((index+1) % slides.length)}><ArrowRight size={21}/></button>
        </div>
      </div>
    </div>
  </section>;
}
