import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { ArrowUpRight, ChevronRight, Menu, X } from 'lucide-react';
import { showDirectory, useSite } from '../data/site';
import { BrandLogo } from './BrandLogo';

export function Header() {
  const site = useSite();
  const { PAGE_TEXT: { Header: copy } } = site;
  const NAV_ITEMS = site.NAV_ITEMS.filter(link => showDirectory(link.path, site));
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const header = useRef<HTMLElement>(null);
  const location = useLocation();
  useEffect(() => setOpen(false), [location]);
  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const outside = (e: Event) => {
      if (!header.current?.contains(e.target as Node)) close();
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        close();
        toggle.current?.focus();
      }
    };
    const desktop = window.matchMedia('(min-width: 1120px)');
    desktop.addEventListener('change', close);
    document.addEventListener('keydown', escape);
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    return () => {
      desktop.removeEventListener('change', close);
      document.removeEventListener('keydown', escape);
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
    };
  }, [open]);

  return <header ref={header} className="masthead">
    <div className="wrap mast-row">
      <Link className="brand" to="/" aria-label={copy.Isolative_Electricals_Private_Limited_Home}><BrandLogo className="brand-logo" /></Link>
      <nav className="primary-nav" aria-label={copy.Primary_Navigation}>
        {NAV_ITEMS.map(({path, label}) => <NavLink to={path} end={path !== '/services'} key={path}>{label}</NavLink>)}
      </nav>
      <Link to="/contact?request=quote" className="action action-orange quote-link">{copy.Get_a_Quote}<ArrowUpRight size={18}/></Link>
      <button ref={toggle} id="menu-toggle" type="button" aria-expanded={open} aria-controls="mobile-navigation"
        aria-label={open ? copy.closeNavigation : copy.openNavigation} onClick={() => setOpen(!open)}>
        {open ? <X/> : <Menu/>}
      </button>
    </div>
    <nav id="mobile-navigation" aria-label={copy.Mobile_Navigation} hidden={!open}>
      {NAV_ITEMS.map(({path,label}) => <NavLink key={path} to={path} end={path !== '/services'} onClick={() => setOpen(false)}>{label}<ChevronRight size={18}/></NavLink>)}
    </nav>
  </header>;
}
