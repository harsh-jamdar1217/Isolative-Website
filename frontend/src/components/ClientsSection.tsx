import {managed} from '../data/entries';
import { useSite } from '../data/site';
import React, { useState, useEffect, useRef } from 'react';
import { useReducedMotion } from './useReducedMotion';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { ClientItem } from '../data/companyData';

/**
 * Renders faithful vector brand lockups matching each of the 29 clients,
 * preserving original aspect ratio, colors, and styling without cropping.
 */
export const ClientLogoMark: React.FC<{ client: ClientItem }> = ({ client }) => {
  const { PAGE_TEXT: { ClientsSection: copy } } = useSite();
  if (client.logoUrl) {
    return (
      <img loading="lazy" decoding="async"
        src={client.logoUrl}
        alt={client.name}
        referrerPolicy="no-referrer"
        className="max-h-12 sm:max-h-14 w-auto max-w-[85%] object-contain mx-auto"
      />
    );
  }

  if ((import.meta.env.PROD && import.meta.env.VITE_MANAGED_CONTENT === 'true') || managed) return <span className="font-semibold text-[#234075]">{client.name}</span>;
  switch (client.id) {
    case 'tata-power':
      return (
        <div className="flex flex-col items-center justify-center text-[#0066B3] select-none">
          <svg viewBox="0 0 60 32" className="h-6 sm:h-7 w-auto mb-0.5" fill="#0066B3">
            <ellipse cx="30" cy="16" rx="24" ry="12" fill="none" stroke="#0066B3" strokeWidth="2.5" />
            <path d="M12 14 C 22 10, 38 10, 48 14 L 45 18 C 37 15, 23 15, 15 18 Z" />
            <rect x="27" y="13" width="6" height="15" rx="1" />
          </svg>
          <span className="text-[10px] sm:text-[11px] font-extrabold tracking-widest leading-none">{copy.TATA}</span>
          <span className="text-[11px] sm:text-xs font-extrabold tracking-wider mt-0.5">{copy.TATA_POWER}</span>
        </div>
      );

    case 'jsw-energy':
      return (
        <div className="flex flex-col items-center justify-center select-none">
          <div className="relative flex items-center">
            <span className="text-xl sm:text-2xl font-black italic tracking-tight text-[#1B4EA0]">{copy.JSW}</span>
            <span className="w-3.5 h-1.5 bg-[#E31E24] rounded-full -ml-2 -mt-3.5 rotate-[-18deg]" />
          </div>
          <span className="text-xs sm:text-sm font-bold text-[#1B4EA0] -mt-1">{copy.Energy}</span>
        </div>
      );

    case 'toshiba':
      return (
        <div className="flex flex-col items-center justify-center select-none">
          <span className="text-lg sm:text-xl font-black tracking-tight text-[#E60012]">{copy.TOSHIBA}</span>
          <span className="text-[9px] sm:text-[10px] font-bold text-slate-800 tracking-tight flex items-center gap-0.5">{copy.Leading_Innovation} <span className="text-[#E60012] font-black">{copy.gtgtgt}</span>
          </span>
        </div>
      );

    case 'acg':
      return (
        <div className="flex flex-col items-center justify-center select-none">
          <div className="px-3.5 py-1 rounded-full bg-[#E31837] text-white font-black text-sm sm:text-base tracking-wider italic">{copy.ACG}</div>
          <span className="text-[9.5px] sm:text-[10px] font-semibold text-[#E31837] mt-1">{copy.Make_it_better}</span>
        </div>
      );

    case 'schreiber':
      return (
        <div className="flex flex-col items-center justify-center select-none">
          <div className="flex items-center gap-1 self-end mr-1.5 -mb-1">
            <span className="w-1.5 h-1.5 bg-emerald-500 rotate-45 inline-block" />
            <span className="w-1.5 h-1.5 bg-amber-400 rotate-45 inline-block" />
            <span className="w-1.5 h-1.5 bg-orange-500 rotate-45 inline-block" />
          </div>
          <span className="text-lg sm:text-xl font-bold text-slate-800 tracking-tight">{copy.Schreiber}</span>
        </div>
      );

    case 'schneider-electric':
      return (
        <div className="flex flex-col items-center justify-center text-[#009530] select-none">
          <span className="text-lg sm:text-xl font-extrabold tracking-tight leading-none">{copy.Schneider}</span>
          <span className="text-[11px] sm:text-xs font-semibold tracking-wider self-end">{copy.Electric}</span>
        </div>
      );

    case 'kirloskar-electric':
      return (
        <div className="flex flex-col items-center justify-center select-none">
          <div className="w-8 h-8 rounded bg-[#1F6E7A] flex items-center justify-center text-white text-[9px] font-serif italic font-bold mb-1">{copy.Kirloskar}</div>
          <span className="text-[9px] font-extrabold text-slate-800 tracking-wider">{copy.KIRLOSKAR_ELECTRIC}</span>
        </div>
      );

    case 'nipro':
      return (
        <div className="flex items-center gap-1.5 select-none">
          <svg viewBox="0 0 36 24" className="w-7 h-5 sm:w-8 sm:h-6 shrink-0" fill="none">
            <path
              d="M6 18 C 2 12, 8 4, 15 10 L 21 15 C 28 21, 34 13, 30 7"
              stroke="#004098"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <path
              d="M6 7 C 10 3, 16 7, 20 13 C 24 19, 30 20, 32 16"
              stroke="#004098"
              strokeWidth="4"
              strokeLinecap="round"
            />
          </svg>
          <div className="text-left">
            <span className="block text-sm sm:text-base font-black text-[#004098] leading-none">{copy.NIPRO}</span>
            <span className="block text-[8px] sm:text-[8.5px] font-semibold text-[#004098] mt-0.5">{copy.Live_Longer_Live_Better}</span>
          </div>
        </div>
      );

    case 'sterling-and-wilson':
      return (
        <div className="flex items-center gap-1.5 select-none">
          <span className="text-[10px] sm:text-[11px] font-bold text-slate-700 tracking-wider border-b-2 border-[#EA5B25] pb-0.5">{copy.STERLING_amp_WILSON}</span>
          <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#A5370C] shrink-0" fill="none" stroke="currentColor" strokeWidth="2">
            <polygon points="12 2 22 12 12 22 2 12" />
          </svg>
        </div>
      );

    case 'hoganas':
      return (
        <div className="flex items-center gap-2 select-none">
          <span className="text-base sm:text-lg font-extrabold text-[#12284C] tracking-tight">{copy.Hgans}</span>
          <div className="w-5 h-5.5 rounded-xs bg-[#12284C] text-white text-[10px] font-bold flex items-center justify-center">{copy.H}</div>
        </div>
      );

    case 'kraft-powercon':
      return (
        <div className="flex flex-col items-start justify-center select-none">
          <span className="text-[11px] sm:text-xs font-black text-slate-900 tracking-tight leading-none">{copy.KRAFT}</span>
          <span className="text-xs sm:text-sm font-black text-slate-900 tracking-tight leading-tight">{copy.POWERCON}</span>
        </div>
      );

    case 'esskay':
      return (
        <div className="flex items-center gap-2 select-none">
          <div className="w-5 h-5 sm:w-6 sm:h-6 bg-[#0095D9] text-white font-bold text-xs flex items-center justify-center rounded-xs">{copy.text_1}</div>
          <span className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">{copy.Ess}<span className="text-[#0095D9]">{copy.k}</span>{copy.ay}</span>
        </div>
      );

    case 'lnt-construction':
      return (
        <div className="flex items-center gap-2 select-none">
          <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-full border-2 border-slate-700 flex items-center justify-center text-[9px] sm:text-[10px] font-black text-slate-800 shrink-0">{copy.LampT}</div>
          <div className="text-left">
            <span className="block text-[11px] sm:text-xs font-bold text-slate-800 leading-tight">{copy.LampT_Construction}</span>
            <span className="block text-[7.5px] sm:text-[8px] italic text-slate-500">{copy.Water_amp_Effluent_Treatment}</span>
          </div>
        </div>
      );

    case 'skyfri-energy':
      return (
        <div className="flex items-baseline gap-1 select-none">
          <span className="text-lg sm:text-xl font-extrabold text-[#0F172A] tracking-tight">{copy.Skyfri}</span>
          <span className="text-xs font-semibold text-[#0284C7]">{copy.Energy}</span>
        </div>
      );

    case 'inspire-clean-energy':
      return (
        <div className="flex flex-col items-center justify-center select-none">
          <div className="flex items-center gap-1.5">
            <span className="w-4 h-4 rounded-full border-2 border-[#A61C5C] flex items-center justify-center text-[9px] text-[#A61C5C] font-bold">
              ✦
            </span>
            <span className="text-base sm:text-lg font-bold text-[#A61C5C] tracking-tight">{copy.inspire}</span>
          </div>
          <span className="text-[8px] sm:text-[9px] font-semibold text-slate-500 tracking-widest uppercase">{copy.CLEAN_ENERGY}</span>
        </div>
      );

    case 'sudhir':
      return (
        <div className="flex flex-col items-center justify-center select-none">
          <div className="flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded-full bg-gradient-to-tr from-[#E31E24] via-amber-400 to-[#1B4EA0] inline-block" />
            <span className="text-sm sm:text-base font-black text-[#12284C] tracking-wide">{copy.SUDHIR}</span>
          </div>
          <span className="text-[8px] text-slate-500 font-medium">{copy.Powering_The_Future}</span>
        </div>
      );

    case 'kec-international':
      return (
        <div className="flex flex-col items-center justify-center select-none">
          <span className="text-xl sm:text-2xl font-black text-[#1B3F8B] tracking-tight leading-none">{copy.KEC}</span>
          <span className="text-[7px] sm:text-[7.5px] font-semibold text-slate-600 tracking-wider mt-0.5">{copy.KEC_INTERNATIONAL_LIMITED}</span>
        </div>
      );

    case 'shree-renuka-sugars':
      return (
        <div className="flex items-center gap-2 select-none">
          <span className="text-xl sm:text-2xl font-black text-[#4EA63B] leading-none">श्री</span>
          <div className="text-left leading-none">
            <span className="block text-[9px] sm:text-[10px] font-bold text-[#4EA63B]">{copy.SHREE}</span>
            <span className="block text-[9px] sm:text-[10px] font-bold text-[#4EA63B]">{copy.RENUKA}</span>
            <span className="block text-[9px] sm:text-[10px] font-extrabold text-[#1E5631]">{copy.SUGARS}</span>
          </div>
        </div>
      );

    case 'bhageria-industries':
      return (
        <div className="flex flex-col items-center justify-center select-none">
          <div className="w-6 h-7 rounded-r-full bg-[#D9232A] text-white font-black text-sm sm:text-base flex items-center justify-center">{copy.B}</div>
          <span className="text-[8.5px] sm:text-[9px] font-bold text-[#D9232A] mt-1">{copy.Bhageria_Industries_Limited}</span>
        </div>
      );

    case 'volt-age-energy':
      return (
        <div className="flex flex-col items-center justify-center select-none">
          <div className="w-6 h-6 rounded-full bg-amber-300 border-2 border-emerald-600 flex items-center justify-center text-[#1B3F8B] font-black text-xs">{copy.V}</div>
          <span className="text-[9px] sm:text-[10px] font-extrabold text-[#1B3F8B] tracking-wider mt-0.5">{copy.VOLTAGE}</span>
          <span className="text-[7px] font-semibold text-emerald-700 tracking-wider">{copy.ENERGY_PVT_LTD}</span>
        </div>
      );

    case 'amplus-solar':
      return (
        <div className="flex items-center gap-2 select-none">
          <div className="w-8 h-8 bg-[#004B87] text-white flex flex-col items-center justify-center rounded-xs shrink-0">
            <span className="text-[11px] font-black leading-none">{copy.M}</span>
            <span className="text-[6.5px] tracking-wider text-amber-400 font-bold mt-0.5">{copy.SOLAR}</span>
          </div>
          <div className="text-left leading-tight">
            <span className="block text-[9.5px] sm:text-[10px] font-extrabold text-[#004B87]">{copy.AMPLUS_SOLAR}</span>
            <span className="block text-[7px] text-slate-500">{copy.A_member_of_Gentari_group}</span>
          </div>
        </div>
      );

    case 'jubilant-ingrevia':
      return (
        <div className="flex flex-col items-center justify-center select-none">
          <div className="w-6 h-4.5 rounded-t-full bg-gradient-to-r from-[#005CAB] via-amber-300 to-emerald-500 mb-1" />
          <span className="text-[10px] sm:text-[11px] font-extrabold italic text-[#004B87] leading-none">{copy.JUBILANT}</span>
          <span className="text-[9px] sm:text-[10px] font-bold text-[#12284C] tracking-wider">{copy.INGREVIA}</span>
        </div>
      );

    case 'meil':
      return (
        <div className="flex items-center gap-2 select-none">
          <div className="w-6 h-6 bg-[#E31E24] text-white font-black text-xs sm:text-sm flex items-center justify-center rounded-xs">{copy.M_}</div>
          <span className="text-xl sm:text-2xl font-black text-[#004B87] tracking-tight">{copy.meil}</span>
        </div>
      );

    case 'shreetech':
      return (
        <div className="flex flex-col items-center justify-center select-none">
          <div className="flex items-center gap-1">
            <span className="text-[#0095D9] font-black text-sm">❖</span>
            <span className="text-xs sm:text-sm font-extrabold text-[#0066B3]">{copy.Shr}<span className="text-[#E31E24]">{copy.ee}</span>{copy.Tech}</span>
          </div>
          <span className="text-[7.5px] font-semibold text-[#0066B3]">{copy.We_Engineer_Infinite_Possibilities}</span>
        </div>
      );

    case 'kalpa-taru':
      return (
        <div className="flex items-center gap-2 select-none">
          <div className="w-5 h-5 bg-[#29A8DF] rounded-xs shrink-0" />
          <div className="text-left leading-tight">
            <span className="block text-[11px] sm:text-xs font-black text-slate-800 tracking-tight">{copy.KALPATARU}</span>
            <span className="block text-[7px] font-bold text-slate-600">{copy.POWER_TRANSMISSION_LIMITED}</span>
          </div>
        </div>
      );

    case 'cleanmax':
      return (
        <div className="flex flex-col items-center justify-center select-none">
          <span className="text-base sm:text-lg font-bold tracking-tight">
            <span className="text-[#58A618]">{copy.Clean}</span>
            <span className="text-slate-600">{copy.Max}</span>
          </span>
          <span className="px-1.5 py-0.5 bg-[#58A618] text-white text-[6.5px] font-bold tracking-widest uppercase">{copy.POWERING_SUSTAINABILITY}</span>
        </div>
      );

    case 'onix-renewable':
      return (
        <div className="flex items-center gap-1.5 select-none">
          <div className="w-6 h-6 rounded-full border-2 border-[#008C72] flex items-center justify-center text-[#008C72] font-bold text-[11px]">
            ⚡
          </div>
          <div className="text-left leading-none">
            <span className="block text-base sm:text-lg font-extrabold text-[#12284C]">{copy.onix}</span>
            <span className="block text-[7.5px] font-semibold text-slate-500">{copy.Renewable_Limited}</span>
          </div>
        </div>
      );

    case 'lnw-construction':
      return (
        <div className="flex flex-col items-center justify-center select-none">
          <div className="flex items-center gap-1.5">
            <span className="text-amber-500 font-black text-xs">▲</span>
            <span className="text-base sm:text-lg font-black text-[#4A3B32] tracking-tight">{copy.LampW}</span>
          </div>
          <span className="text-[7px] font-bold text-slate-500 tracking-wider">{copy.BUILDING_WITH_INTEGRITY}</span>
        </div>
      );

    default: return <span className="font-semibold text-[#234075]">{client.name}</span>;
    case 'paranjape-autocast':
      return (
        <div className="flex items-center gap-2 select-none">
          <div className="w-6 h-7 rounded-b-full border-2 border-slate-900 flex items-center justify-center text-[9px] font-black text-[#D9232A]">{copy.PA}</div>
          <div className="text-left leading-tight">
            <span className="block text-[9px] font-black text-[#B91C1C]">{copy.PARANJAPE}</span>
            <span className="block text-[9px] font-black text-[#B91C1C]">{copy.AUTOCAST}</span>
            <span className="block text-[8px] font-extrabold text-[#B91C1C]">{copy.PVT_LTD}</span>
          </div>
        </div>
      );
  }
};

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
  const [paused, setPaused] = useState(false);
  const [touching, setTouching] = useState(false);
  const reduced = useReducedMotion();
  const stopped = reduced || paused || hovered || touching;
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
        <div className="client-controls">
          {!reduced && <button type="button" onClick={() => setPaused(value => !value)}
            aria-label={(paused ? 'Resume ' : 'Pause ') + copy.carousel}>
            {paused ? <Play size={18}/> : <Pause size={18}/>}
          </button>}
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
