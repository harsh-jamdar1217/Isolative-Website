import { CatalogStatus } from './CatalogStatus';
import { cloud, services, useCatalog } from '../data/catalog';
import { useSite } from '../data/site';
import { useSearchParams } from 'react-router-dom';
import React, { useState } from 'react';
import { MapPin, Phone, Mail, MessageSquare, Linkedin, Copy, Check, ExternalLink } from 'lucide-react';

const multipleServices = 'Multiple / Turnkey Testing & Commissioning';
const otherService = 'Other Electrical Engineering Requirement';

export const ContactSection: React.FC = () => {
  const { SERVICES_LIST: localServices, EQUIPMENT_LIST, PROJECTS_LIST, INDUSTRIES_LIST, FOOTER_SERVICES, SITE_CONFIG, PAGE_TEXT: { ContactSection: copy }, PAGE_IMAGES: { ContactSectionPhoto0, ContactSectionPhoto1 } } = useSite();
  const { items: SERVICES_LIST, status } = useCatalog(services, localServices);
  const [copiedAddress, setCopiedAddress] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const [params] = useSearchParams();
  const requested = params.get('service') || params.get('industry') || '';
  const catalogMatch = requested.length <= 200 && (
    EQUIPMENT_LIST.some(item => item.name === requested) ||
    INDUSTRIES_LIST.some(item => item.name === requested) ||
    PROJECTS_LIST.some(item => 'Project Testing: ' + item.projectName === requested) ||
    (!cloud && FOOTER_SERVICES.some(item => item.serviceName === requested))
  ) ? requested : '';
  const matchedService = SERVICES_LIST.find(service => service.title === requested)?.title || catalogMatch;
  const [selection, setSelection] = useState<{ query: string; value: string }>();
  const options = [...SERVICES_LIST.map(row => row.title), catalogMatch, multipleServices, otherService, ''];
  const serviceRequired = selection?.query === requested && options.includes(selection.value)
    ? selection.value : matchedService;
  const subject = serviceRequired ? 'Quotation request - ' + serviceRequired : 'Electrical service enquiry';
  const draft = 'Hello,\r\n\r\nPlease provide a quotation for ' + (serviceRequired || 'the following work') +
    '.\r\n\r\nSite location: \r\nEquipment and voltage rating: \r\nPreferred dates: \r\nContact number: ';
  const emailLink = 'mailto:' + SITE_CONFIG.contact.emailPrimary + '?subject=' +
    encodeURIComponent(subject) + '&body=' + encodeURIComponent(draft);

  const handleCopyAddress = async () => {
    try {
      await navigator.clipboard.writeText(SITE_CONFIG.contact.addressLines.join(' '));
      setCopyError(false);
      setCopiedAddress(true);
      setTimeout(() => setCopiedAddress(false), 2500);
    } catch {
      setCopyError(true);
    }
  };

  return (
    <section id="contact" className="py-20 lg:py-28 bg-circuit-light border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Heading */}
        <div className="max-w-3xl mb-14">
          <p className="text-xs font-semibold text-[#A5370C] tracking-wider mb-2.5">{copy.Technical_Enquiries_nbspnbsp_Site_Testing}</p>
          <h2 className="text-3xl sm:text-4xl font-bold text-[#0F172A] tracking-tight">{copy.Contact} {SITE_CONFIG.companyName}
          </h2>
          <p className="mt-3.5 text-base sm:text-lg text-slate-600 leading-relaxed">{copy.Discuss_your_electrical_testing_transformer}</p>
        </div>

        {/* Main Two-Column Contact Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Left Column: Corporate Address, Contact Channels & Google Maps Placeholder */}
          <div className="lg:col-span-5 space-y-6">
            {/* Office Address & Direct Channels Card */}
            <div className="bg-white rounded-2xl border border-slate-200/90 p-6 sm:p-8 space-y-6">
              <div>
                <p className="text-xs font-mono-tabular text-[#A5370C] mb-1">{copy.REGISTERED_amp_OPERATIONS_OFFICE}</p>
                <h3 className="text-xl font-bold text-[#0F172A]">
                  {SITE_CONFIG.contact.company}
                </h3>
              </div>

              {/* Office Address */}
              <div className="flex items-start gap-3.5 pt-4 border-t border-slate-100">
                <div className="w-10 h-10 rounded-xl bg-[#234075]/8 text-[#234075] flex items-center justify-center shrink-0 mt-0.5">
                  <MapPin className="w-5 h-5" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{copy.Office_Address}</h4>
                    <button
                      type="button"
                      onClick={handleCopyAddress}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#234075] hover:text-[#EA5B25] transition-colors cursor-pointer"
                    >
                      {copiedAddress ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span className="text-emerald-600">{copy.Copied}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>{copy.Copy}</span>
                        </>
                      )}
                    </button>
                  </div>
                  {copyError && <p role="status">Please select and copy the address manually.</p>}
                  <address className="not-italic text-sm sm:text-base text-slate-700 leading-relaxed mt-1">
                    {SITE_CONFIG.contact.addressLines.map((line, i) => (
                      <span key={i} className="block">
                        {line}
                      </span>
                    ))}
                  </address>
                </div>
              </div>

              {/* Phone */}
              <div className="flex items-start gap-3.5 pt-4 border-t border-slate-100">
                <div className="w-10 h-10 rounded-xl bg-[#EA5B25]/10 text-[#A5370C] flex items-center justify-center shrink-0">
                  <Phone className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{copy.Phone}</h4>
                  <a
                    href={`tel:${SITE_CONFIG.contact.phonePrimary.replace(/\s+/g, '')}`}
                    className="block text-sm sm:text-base font-semibold text-[#0F172A] hover:text-[#EA5B25] transition-colors mt-0.5 font-mono-tabular"
                  >
                    {SITE_CONFIG.contact.phonePrimary}
                  </a>
                  {SITE_CONFIG.contact.phoneSecondary && (
                    <p className="text-xs text-slate-500 mt-0.5 font-mono-tabular">{copy.Alt} {SITE_CONFIG.contact.phoneSecondary}
                    </p>
                  )}
                </div>
              </div>

              {/* Email */}
              <div className="flex items-start gap-3.5 pt-4 border-t border-slate-100">
                <div className="w-10 h-10 rounded-xl bg-[#234075]/8 text-[#234075] flex items-center justify-center shrink-0 mt-0.5">
                  <Mail className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">{copy.Email}</h4>
                  <div className="space-y-1">
                    <a
                      href={`mailto:${SITE_CONFIG.contact.emailPrimary}`}
                      className="block text-sm sm:text-base font-semibold text-[#0F172A] hover:text-[#EA5B25] transition-colors break-all"
                    >
                      {SITE_CONFIG.contact.emailPrimary}
                    </a>
                    {SITE_CONFIG.contact.emailSecondary && (
                      <a
                        href={`mailto:${SITE_CONFIG.contact.emailSecondary}`}
                        className="block text-xs sm:text-sm text-slate-600 hover:text-[#EA5B25] transition-colors break-all"
                      >
                        {SITE_CONFIG.contact.emailSecondary}
                      </a>
                    )}
                    {SITE_CONFIG.contact.emailHr && (
                      <a
                        href={`mailto:${SITE_CONFIG.contact.emailHr}`}
                        className="block text-xs sm:text-sm text-slate-600 hover:text-[#EA5B25] transition-colors break-all"
                      >
                        {SITE_CONFIG.contact.emailHr}
                      </a>
                    )}
                  </div>
                </div>
              </div>

              {/* WhatsApp & LinkedIn */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100">
                <a
                  href={`https://wa.me/${SITE_CONFIG.contact.whatsappNumber}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 p-3.5 rounded-xl bg-[#F8FAFC] hover:bg-slate-100 border border-slate-200/80 transition-colors"
                >
                  <MessageSquare className="w-5 h-5 text-[#A5370C] shrink-0" />
                  <div className="min-w-0">
                    <span className="block text-xs font-semibold text-slate-500">{copy.WhatsApp}</span>
                    <span className="block text-xs font-semibold text-[#0F172A] truncate font-mono-tabular">
                      {SITE_CONFIG.contact.whatsappDisplay}
                    </span>
                  </div>
                </a>

                <a
                  href={SITE_CONFIG.contact.linkedInUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={copy.Isolative_Electricals_Private_Limited_LinkedIn}
                  className="flex items-center gap-3 p-3.5 rounded-xl bg-[#F8FAFC] hover:bg-slate-100 border border-slate-200/80 transition-colors cursor-pointer"
                >
                  <Linkedin className="w-5 h-5 text-[#234075] shrink-0" />
                  <div className="min-w-0">
                    <span className="block text-xs font-semibold text-slate-500">{copy.LinkedIn}</span>
                    <span className="block text-xs font-semibold text-[#0F172A] truncate">{copy.Company_Profile}</span>
                  </div>
                </a>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/90 p-6 sm:p-10">
            <div className="mb-7 pb-5 border-b border-slate-100">
              <p className="text-xs font-mono-tabular text-[#A5370C] mb-1">{copy.REQUEST_FOR_QUOTATION_TECHNICAL_CONSULTATION}</p>

              <h3 className="text-2xl font-bold text-[#0F172A]">Request a quotation by email</h3>
              <p className="text-sm text-slate-600 mt-2">Choose a service or leave it open for a general enquiry.</p>
            </div>
            <div>
                  <CatalogStatus status={status} label="services" retry={services.refresh} />
                  <label
                    htmlFor="enquiry-service"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >Service or equipment</label>
                  <select
                    id="enquiry-service"
                    value={serviceRequired}
                    onChange={(e) => setSelection({query: requested, value: e.target.value})}
                    className="w-full px-4 py-3 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 min-w-0 focus:border-[#234075] focus:ring-2 focus:ring-[#234075]/15 transition-all"
                  >
                    <option value="" >General enquiry</option>
                    {catalogMatch && !SERVICES_LIST.some(item=>item.title===catalogMatch) &&
                      <option value={catalogMatch}>{catalogMatch}</option>}
                    {SERVICES_LIST.map((service) => (
                      <option key={service.id} value={service.title}>
                        {service.title}
                      </option>
                    ))}
                    <option value={multipleServices}>{copy.Multiple_Complete_Substation_Testing_amp}</option>
                    <option value={otherService}>{copy.Other_Electrical_Engineering_Requirement}</option>
                  </select>
                </div>

            <div className="my-6 rounded-xl bg-slate-50 p-5 text-slate-700">
              <h4 className="font-semibold text-[#234075]">What to include</h4>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm">
                <li>Site location and equipment voltage rating</li>
                <li>Testing scope and preferred dates</li>
                <li>Your company and callback number</li>
              </ul>
            </div>
            <a href={emailLink} className="inline-flex items-center gap-2 rounded-lg bg-[#C2410C] px-6 py-3 font-bold text-white hover:bg-[#9A3412]">
              <Mail size={18} aria-hidden="true" /> Open email draft
            </a>
            <p className="mt-4 text-sm leading-6 text-slate-600">
              Review and send the draft in your email app. If it doesn’t open, write to{' '}
              <strong className="break-all">{SITE_CONFIG.contact.emailPrimary}</strong>.
            </p>
          </div>
        </div>

        {/* Our Office Location — Corporate Gallery & Address */}
        <div className="mt-10 lg:mt-12 bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 sm:p-8 lg:p-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 mb-7 border-b border-slate-100">
            <div>
              <p className="text-xs font-mono-tabular uppercase tracking-wider text-[#A5370C] mb-1.5">{copy.Registered_amp_Operations_Office_nbspnbsp}</p>
              <h3 className="text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight">{copy.Our_Office_Location}</h3>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 max-w-md">{copy.Isolative_Electricals_Private_Limited_mdash}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-[9fr_16fr] gap-6 lg:gap-8 items-stretch">
            {/* Main Office Building Exterior Photograph (Left on Desktop) */}
            <figure className="h-full flex flex-col rounded-2xl overflow-hidden border border-slate-200/80 bg-slate-50 shadow-md">
              <div className="bg-slate-100 overflow-hidden">
                <img
                  src={ContactSectionPhoto0}
                  alt={copy.Isolative_Electricals_Private_Limited_complete}
                  width={1086}
                  height={1448}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-auto block"
                />
              </div>
              <figcaption className="mt-auto px-4 py-3.5 bg-white border-t border-slate-100 flex items-center justify-between gap-3">
                <div>
                  <span className="block text-xs sm:text-sm font-semibold text-[#0F172A]">{copy.Office_Building_Exterior}</span>
                  <span className="block text-xs text-slate-500">{copy.Taj_Nandanvan_Society_Shivajinagar_Road}</span>
                </div>
                <span className="text-[11px] font-mono-tabular font-semibold uppercase tracking-wider text-[#234075] bg-[#234075]/8 px-2.5 py-1 rounded-md shrink-0">{copy.Head_Office}</span>
              </figcaption>
            </figure>

            {/* Secondary Signboard & Entrance Photograph (Right on Desktop) */}
            <figure className="h-full flex flex-col rounded-2xl overflow-hidden border border-slate-200/80 bg-slate-50 shadow-md">
              <div className="bg-slate-100 overflow-hidden">
                <img
                  src={ContactSectionPhoto1}
                  alt={copy.Isolative_Electricals_Private_Limited_company}
                  width={1504}
                  height={1128}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-auto block"
                />
              </div>
              <figcaption className="mt-auto px-4 py-3.5 bg-white border-t border-slate-100 flex items-center justify-between gap-3">
                <div>
                  <span className="block text-xs sm:text-sm font-semibold text-[#0F172A]">{copy.Company_Name_Board_amp_Entrance}</span>
                  <span className="block text-xs text-slate-500">{copy.Office_No_1_mdash_Reception}</span>
                </div>
                <span className="text-[11px] font-mono-tabular font-semibold uppercase tracking-wider text-[#A5370C] bg-[#EA5B25]/10 px-2.5 py-1 rounded-md shrink-0">{copy.Entrance}</span>
              </figcaption>
            </figure>
          </div>

          {/* Complete Address & Prominent Google Maps Action Card Below Photographs */}
          <div className="mt-6 lg:mt-8 bg-[#0B1528] text-white rounded-2xl border border-slate-800 p-6 sm:p-7 shadow-md">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-mono-tabular uppercase tracking-wider text-[#FFB85A]">{copy.Our_Office_Location}</span>
                <div className="w-9 h-9 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center shrink-0">
                  <MapPin className="w-4 h-4 text-[#A5370C]" />
                </div>
              </div>

              <address className="not-italic text-sm sm:text-base text-slate-200 leading-relaxed space-y-0.5">
                {SITE_CONFIG.contact.addressLines.map((line,i) => <span className="block" key={i}>{line}</span>)}
              </address>
            </div>

            <div className="pt-5 mt-5 border-t border-white/10">
              <a
                href={SITE_CONFIG.contact.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3 text-sm font-bold text-white bg-[#C2410C] hover:bg-[#9A3412] active:bg-[#bd4215] rounded-xl shadow-xs transition-colors whitespace-nowrap"
              >
                <MapPin className="w-4 h-4 shrink-0" />
                <span>{copy.View_on_Google_Maps}</span>
                <ExternalLink className="w-3.5 h-3.5 opacity-90 shrink-0" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
