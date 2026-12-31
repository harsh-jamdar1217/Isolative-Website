import { services, useCatalog } from '../data/catalog';
import { showDirectory, useSite } from '../data/site';
import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronDown, MapPin, Phone, Mail, Linkedin, MessageSquare } from 'lucide-react';

import { BrandLogo } from './BrandLogo';

function LinkGroup({title, children}: { title: string; children: React.ReactNode }) {
  const [expanded, setExpanded] = useState(false);
  return <div className="footer-links">
    <h3 className="text-xs font-semibold text-white uppercase tracking-wider">
      <span>{title}</span>
      <button type="button" aria-expanded={expanded} onClick={() => setExpanded(open => !open)}>
        {title}<ChevronDown size={16} aria-hidden="true"/>
      </button>
    </h3>
    <ul className="space-y-1" data-expanded={expanded}>{children}</ul>
  </div>;
}

export const Footer: React.FC = () => {
  const site = useSite();
  const { SITE_CONFIG, SERVICES_LIST, FILTER_TABS, PAGE_TEXT: { Footer: copy } } = site;
  const QUICK_LINKS = site.QUICK_LINKS.filter(link => showDirectory(link.path, site));
  const { items } = useCatalog(services, SERVICES_LIST);
  const { pathname } = useLocation();
  const links = FILTER_TABS.filter(tab => items.some(row => row.category === tab.id)).slice(0, 5);

  return (
    <footer className="bg-[#0B1528] text-slate-300 border-t border-slate-800">
      {/* Top Brand Accent Line */}
      <div className="h-px bg-white/15" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-5">
        <div className="footer-grid">
          {/* Column 1: Company Logo, Tagline & Socials */}
          <div className="footer-brand space-y-3">
            <Link
              to="/"
              className="inline-block bg-white px-2 py-1.5 rounded-xl shadow-xs focus-visible:outline-2 focus-visible:outline-[#EA5B25]"
            >
              <BrandLogo className="h-10" />
            </Link>

            <p className="text-sm font-semibold text-[#EB962A]">
              {SITE_CONFIG.tagline}
            </p>

            <p className="text-sm text-slate-400 leading-relaxed max-w-sm">{copy.Electrical_engineering_company_specializing_in}</p>

            {/* Social Links: LinkedIn & WhatsApp */}
            <div className="footer-social flex items-center gap-2">
              <a
                href={SITE_CONFIG.contact.linkedInUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white/7 hover:bg-[#EA5B25] text-xs font-semibold text-white transition-colors duration-150"
                aria-label={copy.Isolative_Electricals_on_LinkedIn}
              >
                <Linkedin className="w-4 h-4" />
                <span>{copy.LinkedIn}</span>
              </a>

              <a
                href={`https://wa.me/${SITE_CONFIG.contact.whatsappNumber}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white/7 hover:bg-[#EA5B25] text-xs font-semibold text-white transition-colors duration-150"
                aria-label={copy.Connect_on_WhatsApp}
              >
                <MessageSquare className="w-4 h-4" />
                <span>{copy.WhatsApp}</span>
              </a>
            </div>
          </div>

          {/* Column 2: Dedicated Page Quick Links */}
          <LinkGroup key={pathname + "-Quick_Links"} title={copy.Quick_Links}>
              {QUICK_LINKS.map((link) => (
                <li key={link.label}>
                  <Link
                    to={link.path}
                    className="text-sm text-slate-300 hover:text-[#EB962A] transition-colors duration-150"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
          </LinkGroup>

          {/* Column 3: Services */}
          <LinkGroup key={pathname + "-Our_Services"} title={copy.Our_Services}>
              {links.map(group => (
                <li key={group.id}>
                  <Link to={'/services?category='+group.id} className="text-sm text-slate-300 hover:text-[#EB962A]">
                    {group.shortLabel}
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  to="/services"
                  className="text-xs font-semibold text-[#ffa263] hover:text-white transition-colors inline-flex items-center gap-1"
                >{copy.View_All_13_Services_rarr}</Link>
              </li>
          </LinkGroup>

          {/* Column 4: Contact Details */}
          <div className="footer-contact space-y-2.5">
            <h3 className="text-xs font-semibold text-white uppercase tracking-wider mb-2">{copy.Contact}</h3>

            <div className="flex items-start gap-3">
              <MapPin className="w-4 h-4 text-[#EA5B25] shrink-0 mt-1" />
              <address className="not-italic text-xs sm:text-sm text-slate-300 leading-relaxed">
                {SITE_CONFIG.contact.addressLines.join(' ')}
              </address>
            </div>

            <div className="flex items-center gap-3">
              <Mail className="w-4 h-4 text-[#EA5B25] shrink-0" />
              <a
                href={`mailto:${SITE_CONFIG.contact.emailPrimary}`}
                className="text-xs sm:text-sm text-slate-300 hover:text-white transition-colors break-all"
              >
                {SITE_CONFIG.contact.emailPrimary}
              </a>
            </div>

            <div className="flex items-center gap-3">
              <Phone className="w-4 h-4 text-[#EA5B25] shrink-0" />
              <a
                href={`tel:${SITE_CONFIG.contact.phonePrimary.replace(/\s+/g, '')}`}
                className="text-xs sm:text-sm text-slate-300 hover:text-white transition-colors font-mono tabular-nums"
              >
                {SITE_CONFIG.contact.phonePrimary}
              </a>
            </div>

            <div className="pt-2">
              <Link
                to="/contact"
                className="inline-flex items-center justify-center w-full py-2 px-3 text-xs font-semibold text-white bg-[#C2410C] hover:bg-[#9A3412] rounded-lg transition-colors"
              >{copy.Send_Us_an_Enquiry}</Link>
            </div>
          </div>
        </div>

        {/* Bottom Copyright Bar */}
        <div className="mt-6 pt-4 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400">
          <p>© {new Date().getFullYear()} {SITE_CONFIG.companyName}. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-4 text-slate-300">
            <span className="hidden lg:inline">{copy.Professional_nbspnbsp_Reliable_nbspnbsp_Technical}</span>
            <Link to="/privacy-policy" className="underline">{copy.Privacy_policy}</Link>
          </div>
        </div>
      </div>
    </footer>
  );
};
