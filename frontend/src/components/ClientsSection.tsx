import {managed} from '../data/entries';
import { useSite } from '../data/site';
import React, { useState, useEffect, useRef } from 'react';
import { useReducedMotion } from './useReducedMotion';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { ClientItem } from '../data/companyData';

// The company profile supplies artwork only. The current catalog controls which cards appear.
const profileLogos = import.meta.glob<string>('../assets/clients/*.{png,jpeg}', {
  eager: true, import: 'default', query: '?url&no-inline',
});

function ClientLogoMark({ client }: { client: ClientItem }) {
  const key = client.name.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g, '');
  const base = '../assets/clients/' + key;
  const profileLogo = profileLogos[base + '.png'] ?? profileLogos[base + '.jpeg'];
  const [failed, setFailed] = useState<string[]>([]);
  const src = [client.logoUrl, profileLogo].find(url => url && !failed.includes(url));
  if (!src) return <span className="font-semibold text-[#234075]">{client.name}</span>;
  return <img className="client-logo" src={src} alt={client.name} loading="lazy" decoding="async"
    referrerPolicy="no-referrer" draggable={false} onError={() => setFailed(list => [...list, src])}/>;
}

export const ClientsSection: React.FC = () => {
  const { CLIENTS_LIST } = useSite();
  if(managed && CLIENTS_LIST.length>0 && CLIENTS_LIST.length<=5) return <section className="wrap py-12">
    <h2 className="text-2xl font-bold text-center mb-8">Our clients</h2>
    <div className="flex flex-wrap justify-center items-center gap-7">{CLIENTS_LIST.map(client=>
      <div key={client.id} className="w-44 text-center"><ClientLogoMark client={client}/></div>)}</div>
  </section>;
  return CLIENTS_LIST.length ? <Carousel key={CLIENTS_LIST.length} /> : null;
};

// Each copy is exactly one track width, including the gap after the last logo.
const timePerLogo = 3900;

function Carousel() {
  const { CLIENTS_LIST: clients, PAGE_TEXT: { ClientsSection: copy } } = useSite();
  const track = useRef<HTMLDivElement>(null);
  const animation = useRef<Animation | null>(null);
  const touch = useRef<number | null>(null);
  const [hovered, setHovered] = useState(false);
  const [keyboardFocus, setKeyboardFocus] = useState(false);
  const [touching, setTouching] = useState(false);
  const reduced = useReducedMotion();
  const stopped = reduced || keyboardFocus || hovered || touching;
  const duration = clients.length * timePerLogo;

  useEffect(() => {
    const motion = track.current!.animate(
      [{ transform: 'translateX(0)' }, { transform: 'translateX(-100%)' }],
      { duration, iterations: Infinity, easing: 'linear' }
    );
    animation.current = motion;
    return () => motion.cancel();
  }, [duration]);

  useEffect(() => {
    if (stopped) animation.current?.pause();
    else animation.current?.play();
  }, [stopped, duration]);

  function move(step: number) {
    const motion = animation.current;
    if (motion) motion.currentTime = (Number(motion.currentTime) + step * timePerLogo + duration) % duration;
  }

  function endTouch(event: React.TouchEvent) {
    if (touch.current !== null) {
      const distance = touch.current - event.changedTouches[0].clientX;
      if (Math.abs(distance) > 40) move(Math.sign(distance));
    }
    touch.current = null;
    setTouching(false);
  }

  return <section id="clients" aria-label="Industrial and utility clients"
    className="py-12 sm:py-16 lg:py-20 bg-white border-b border-slate-200/80 select-none"
    onPointerEnter={event => { if (event.pointerType === 'mouse') setHovered(true); }}
    onPointerLeave={event => { if (event.pointerType === 'mouse') setHovered(false); }}>
    <div className="wrap">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6 sm:mb-8">
        <div>
          <p className="eyebrow">Our clients</p>
          <h2>Industrial and utility clients</h2>
          <p className="mt-2 text-sm sm:text-base text-slate-600 max-w-2xl leading-relaxed">
            {copy.Serving_premier_utilities_energy_developers}
          </p>
        </div>
        <div className="client-controls"
          onFocus={event => setKeyboardFocus(event.target.matches(':focus-visible'))}
          onBlur={() => setKeyboardFocus(false)}>
          <button type="button" onClick={() => move(-1)} aria-label={copy.Slide_to_previous_logo}><ChevronLeft/></button>
          <button type="button" onClick={() => move(1)} aria-label={copy.Slide_to_next_logo}><ChevronRight/></button>
        </div>
      </div>
      <div className="client-viewport"
        onTouchStart={event => { touch.current = event.touches[0].clientX; setTouching(true); }}
        onTouchEnd={endTouch} onTouchCancel={() => { touch.current = null; setTouching(false); }}>
        <div ref={track} className="client-track" style={{'--count': clients.length} as React.CSSProperties}>
          {[0, 1].map(group => <ul key={group} className="client-set" aria-hidden={group === 1}>
            {clients.map(client => <li key={client.id} title={client.name + ' — ' + client.sectorLabel}>
              <ClientLogoMark client={client}/>
            </li>)}
          </ul>)}
        </div>
      </div>
    </div>
  </section>;
}
