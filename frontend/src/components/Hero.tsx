import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ArrowUpRight, Pause, Play } from 'lucide-react';
import { useSite } from '../data/site';
import { useReducedMotion } from './useReducedMotion';

const interval = 3000;

export function Hero() {
  const { PAGE_TEXT: {Hero: copy}, PAGE_IMAGES: images, introduction, PROJECTS_LIST, INDUSTRIES_LIST, EQUIPMENT_LIST } = useSite();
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
  const count = slides.length;
  const [frame, setFrame] = useState({index: 0, previous: -1, direction: 1});
  const {index, previous, direction} = frame;
  const [paused, setPaused] = useState(false);
  const [reading, setReading] = useState(false);
  const reduced = useReducedMotion();
  const rotating = !reduced && !paused && !reading;

  useEffect(() => {
    if (!rotating) return;
    const timer = window.setTimeout(() => {
      setFrame({index: (index + 1) % count, previous: index, direction: 1});
    }, interval);
    return () => window.clearTimeout(timer);
  }, [rotating, index, count]);

  function select(next: number, step: number) {
    if (next !== index) setFrame({index: next, previous: index, direction: step});
  }

  return <section className="feature" aria-roledescription="carousel" aria-label="Engineering capabilities"
    data-direction={direction}>
    <div className="feature-panels" aria-live={rotating ? 'off' : 'polite'}
      onFocusCapture={() => setReading(true)} onBlurCapture={() => setReading(false)}>
      {slides.map((slide, i) => {
        const active = i === index;
        const Heading = active ? 'h1' : 'div';
        const state = active ? (previous < 0 ? 'initial' : 'enter') : i === previous ? 'exit' : 'hidden';
        return <div key={slide.image} className="feature-panel" data-state={state} inert={!active}
          aria-hidden={!active}>
          <img className={'feature-photo frame-' + i} src={slide.image} alt="" fetchPriority={i === 0 ? 'high' : 'low'}/>
          <div className="wrap feature-stage">
            <div className="feature-copy">
              <p className="eyebrow">{slide.eyebrow}</p>
              <Heading className="feature-title">{slide.line}<br/><span>&amp;</span> {slide.end}</Heading>
              <p className="feature-summary">{slide.text}</p>
              <div className="feature-links">
                <Link className="action action-orange" to={slide.path}>{slide.link}<ArrowRight size={19}/></Link>
                <Link className="action action-outline" to={PROJECTS_LIST.length ? '/projects' : '/contact'}>
                  {PROJECTS_LIST.length ? 'Our Projects' : 'Contact us'}<ArrowUpRight size={18}/>
                </Link>
              </div>
            </div>
          </div>
        </div>;
      })}
    </div>
    <div className="wrap feature-foot">
      <div className="steps">
        <span>0{index + 1}</span>
        {slides.map((item, i) => <button type="button" key={item.image} aria-label={'Show ' + item.eyebrow}
          aria-pressed={index === i} onClick={() => select(i, i > index ? 1 : -1)} />)}
        <span>0{count}</span>
      </div>
      <div className="arrows">
        {!reduced && <button aria-label={paused ? 'Resume slides' : 'Pause slides'} onClick={() => setPaused(p => !p)}>
          {paused ? <Play size={18}/> : <Pause size={18}/>}
        </button>}
        <button aria-label="Previous slide" onClick={() => select((index + count - 1) % count, -1)}><ArrowLeft size={21}/></button>
        <button aria-label="Next slide" onClick={() => select((index + 1) % count, 1)}><ArrowRight size={21}/></button>
      </div>
    </div>
  </section>;
}
