import { CatalogStatus } from './CatalogStatus';
import { services, useCatalog } from '../data/catalog';
import { useSite } from '../data/site';
import { Modal } from '../components/Modal';
import React, { useState } from 'react';
import {
  ArrowRight,
  X,
  CheckCircle2,
  Search,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { ServiceItem } from '../data/companyData';
import { ServiceElectricalIcon } from './ElectricalIcons';

interface ServicesSectionProps {
  onSelectServiceQuote: (serviceName: string) => void;
}






export const ServicesSection: React.FC<ServicesSectionProps> = ({ onSelectServiceQuote }) => {
  const { SERVICES_LIST: localServices, FILTER_TABS, PAGE_TEXT: { ServicesSection: copy } } = useSite();
  const { items: SERVICES_LIST, status } = useCatalog(services, localServices);
  const [params, setParams] = useSearchParams();
  const activeFilter = FILTER_TABS.find(tab => tab.id === params.get('category'))?.id ?? 'all';
  const [selection, setSelectedService] = useState<ServiceItem | null>(null);
  const selectedService = SERVICES_LIST.find(row => row.id === selection?.id);

  const query = params.get('q') || '';
  const words = query.trim().toLowerCase().split(/\s+/);
  const matching = SERVICES_LIST.filter(item => {
    const text = [item.title, item.categoryLabel, item.shortDescription, ...item.keyActivities].join(' ').toLowerCase();
    return words.every(word => text.includes(word));
  });
  const filteredServices = matching.filter(item => activeFilter === 'all' || item.category === activeFilter);

  function updateFilter(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  }

  return (
    <section
      id="services"
      aria-labelledby="services-main-heading"
      className="catalog-section border-b border-slate-200/80 scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="catalog-head">
          <h2 id="services-main-heading">Service directory</h2>
          <label className="service-search">
            <Search size={18} aria-hidden="true"/>
            <input type="search" aria-label="Search services" placeholder="Search tests or equipment"
              value={query} maxLength={100} onChange={e => updateFilter('q', e.target.value)}/>
          </label>
        </div>
        <CatalogStatus status={status} label="services" retry={services.refresh} />
        {status === 'ready' && !SERVICES_LIST.length && (
          <p role="status" className="mb-6">No services are currently listed here. Contact our team for assistance.</p>
        )}
        {/* Category Filters Bar */}
        <div className="mb-6">
          <div
            className="catalog-tabs"
            role="group"
            aria-label={copy.Filter_services_by_category}
          >
            {FILTER_TABS.map((tab) => {
              const isActive = activeFilter === tab.id;
              const count =
                tab.id === 'all'
                  ? matching.length
                  : matching.filter((s) => s.category === tab.id).length;

              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => updateFilter('category', tab.id === 'all' ? '' : tab.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-xl border transition-all duration-150 whitespace-nowrap cursor-pointer shrink-0 ${
                    isActive
                      ? 'bg-[#234075] border-[#234075] text-white shadow-xs'
                      : 'bg-white border-slate-200 text-slate-600 hover:text-[#234075] hover:border-[#234075]/40 hover:bg-slate-50'
                  }`}
                >
                  <span>{tab.shortLabel}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {status === 'ready' && SERVICES_LIST.length > 0 && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
            <span role="status">{filteredServices.length ? filteredServices.length+' of '+SERVICES_LIST.length+' services' : 'No matching services. Try another test name or category.'}</span>
            {(query || activeFilter !== 'all') && <button type="button" className="underline font-semibold" onClick={() => setParams({}, {replace:true})}>Clear filters</button>}
          </div>
        )}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredServices.map((service) => (
            <article
              key={service.id}
              className="group bg-white rounded-2xl border border-slate-200/90 hover:border-[#234075]/50 shadow-2xs hover:shadow-md p-6 sm:p-7 flex flex-col justify-between transition-all duration-200 hover:-translate-y-1 h-full"
            >
              <div>
                {service.imageUrl && <img src={service.imageUrl} alt={service.imageAlt || service.title} loading="lazy" className="mb-5 aspect-video w-full rounded-xl object-cover" />}
                {/* Card Header: Technical Electrical Icon & Service Index / Category Badge */}
                <div className="flex items-start justify-between gap-4 mb-4">
                  <div className="w-12 h-12 rounded-xl bg-[#234075]/8 group-hover:bg-[#234075] text-[#234075] group-hover:text-white flex items-center justify-center transition-colors duration-200 shrink-0">
                    <ServiceElectricalIcon name={service.iconName} className="w-6 h-6" />
                  </div>

                  <div className="flex flex-col items-end">
                    <span className="font-mono-tabular text-[11px] font-semibold text-slate-600">
                      #{service.number}
                    </span>
                    <span className="mt-1 px-2.5 py-0.5 rounded-full bg-slate-100 group-hover:bg-[#234075]/10 text-slate-600 group-hover:text-[#234075] text-[10px] font-bold tracking-tight transition-colors">
                      {service.categoryLabel}
                    </span>
                  </div>
                </div>

                {/* Service Name */}
                <h3 className="text-lg font-bold text-[#0F172A] group-hover:text-[#234075] transition-colors duration-150 mb-2.5 leading-snug">
                  <Link className="hover:underline underline-offset-4" to={'/services/'+service.id}>{service.title}</Link>
                </h3>

                {/* Short, Simple, Easy-to-Understand Description (approx 15-25 words) */}
                <p className="text-sm text-slate-600 leading-relaxed font-normal">
                  {service.shortDescription}
                </p>
              </div>

              {/* Card Footer: Subtle "Learn More" & "Enquire About This Service" */}
              <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                <button
                  type="button"
                  aria-label={'Quick view of '+service.title} onClick={() => setSelectedService(service)}
                  className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#234075] hover:text-[#09645E] transition-colors cursor-pointer group/link"
                >
                  <span>Quick view</span>

                </button>

                <button
                  type="button"
                  onClick={() => onSelectServiceQuote(service.title)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-orange-50 hover:bg-[#ac400e] text-[#9c3505] hover:text-white text-xs font-semibold transition-all duration-150 cursor-pointer border border-orange-200 hover:border-transparent"
                >
                  <span>{copy.Enquire_Service}</span>
                </button>
              </div>
            </article>
          ))}
        </div>

      </div>

      {/* Service Detail Modal (Learn More) */}
      {selectedService && (
        <Modal label={copy.Service_details} onClose={() => setSelectedService(null)}>
          <div
            className="bg-white rounded-2xl max-w-xl w-full p-6 sm:p-8 border border-slate-200 shadow-xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 mb-5">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-xl bg-[#234075]/10 text-[#234075] flex items-center justify-center shrink-0">
                  <ServiceElectricalIcon name={selectedService.iconName} className="w-6 h-6" />
                </div>
                <div>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#0D9488]/10 text-[#09645E] text-[11px] font-bold">
                    {selectedService.categoryLabel}
                  </span>
                  <h3
                    id="service-modal-title"
                    className="text-xl sm:text-2xl font-bold text-[#0F172A] mt-1"
                  >
                    {selectedService.title}
                  </h3>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedService(null)}
                className="p-2 rounded-lg text-slate-600 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                aria-label={copy.Close_service_details}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {selectedService.imageUrl && <img src={selectedService.imageUrl} alt={selectedService.imageAlt || selectedService.title} className="mb-5 max-h-72 w-full rounded-xl object-contain" />}
            {/* Why This Test is Important */}
            <div className="mb-5 p-3.5 rounded-xl bg-teal-50/70 border border-teal-200/80 text-xs sm:text-sm">
              <span className="font-bold text-[#09645E] block text-[11px] uppercase tracking-wider mb-1">{copy.Why_This_Test_Is_Important}</span>
              <p className="text-slate-700 font-medium leading-relaxed">
                {selectedService.importance}
              </p>
            </div>

            {/* Detailed Overview */}
            <div className="mb-6">
              <h4 className="text-xs font-semibold text-[#234075] uppercase tracking-wider mb-2">{copy.Engineering_Overview}</h4>
              <p className="text-sm text-slate-600 leading-relaxed font-normal">
                {selectedService.detailedOverview}
              </p>
            </div>

            {/* Scope & Key Diagnostic Activities */}
            <div className="bg-[#F8FAFC] rounded-xl p-5 border border-slate-200/80 mb-6">
              <h4 className="text-xs font-semibold text-[#234075] tracking-wider uppercase mb-3">{copy.Typical_Scope_amp_Diagnostic_Activities}</h4>
              <ul className="space-y-2.5">
                {selectedService.keyActivities.map((activity, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700">
                    <CheckCircle2 className="w-4 h-4 text-[#09645E] shrink-0 mt-0.5" />
                    <span>{activity}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Modal Actions */}
            <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setSelectedService(null)}
                className="px-4 py-2.5 text-sm font-medium text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >{copy.Close}</button>
              <Link className="text-link" to={'/services/'+selectedService.id}>Full details <ArrowRight size={16}/></Link>

              <button
                type="button"
                onClick={() => {
                  const title = selectedService.title;
                  setSelectedService(null);
                  onSelectServiceQuote(title);
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#C2410C] hover:bg-[#9A3412] rounded-lg transition-colors whitespace-nowrap cursor-pointer shadow-xs"
              >
                <span>{copy.Enquire_About_This_Service}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
};
