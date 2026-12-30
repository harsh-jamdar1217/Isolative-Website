import { CatalogStatus } from './CatalogStatus';
import { services, useCatalog } from '../data/catalog';
import { useSite } from '../data/site';
import { Modal } from '../components/Modal';
import React, { useState } from 'react';
import {
  ArrowRight, ChevronDown,
  X,
  CheckCircle2,
  Cable, CircuitBoard, Cog, Droplets, Factory, Network, PanelsTopLeft, ScanLine, UtilityPole,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { ServiceItem } from '../data/companyData';
import { ServiceElectricalIcon } from './ElectricalIcons';
import { CatalogDirectory, useDirectory } from './CatalogDirectory';

interface ServicesSectionProps {
  onSelectServiceQuote: (serviceName: string) => void;
}

const icons = {
  transformer: UtilityPole, switchgear: Network, protection: CircuitBoard, generators: Factory,
  motors: Cog, oil: Droplets, cables: Cable, solar: PanelsTopLeft, advanced: ScanLine,
};

const hints = {
  transformer: 'Windings, bushings, tap changers and frequency response.',
  switchgear: 'Current and potential transformers, breakers, isolators and busbars.',
  protection: 'Protection schemes, relay timing and trip circuits.',
  motors: 'Winding resistance, insulation and AC withstand tests.',
  generators: 'Stator, rotor, exciter and diode checks.',
  cables: 'Insulation, high voltage and very low frequency tests.',
  oil: 'Oil quality, dissolved gases and dielectric strength.',
  solar: 'Plant equipment, grid protection and pre-commissioning checks.',
  advanced: 'Specialist testing and diagnostic measurements.',
};

export const ServicesSection: React.FC<ServicesSectionProps> = ({ onSelectServiceQuote }) => {
  const { SERVICES_LIST: localServices, FILTER_TABS, PAGE_TEXT: { ServicesSection: copy } } = useSite();
  const { items: SERVICES_LIST, status } = useCatalog(services, localServices);
  const directory = useDirectory(FILTER_TABS.map(tab => {
    const rows = SERVICES_LIST.filter(item => item.category === tab.id);
    return {
      ...tab, count: rows.length, icon: tab.id === 'all' ? undefined : icons[tab.id],
      hint: tab.id === 'all' ? undefined : hints[tab.id],
    };
  }));
  const [selection, setSelectedService] = useState<ServiceItem | null>(null);
  const selectedService = SERVICES_LIST.find(row => row.id === selection?.id);

  const words = directory.query.trim().toLowerCase().split(/\s+/);
  const filteredServices = SERVICES_LIST.filter(item => {
    if (directory.current && directory.current.id !== item.category) return false;
    const text = [item.title, item.categoryLabel, item.shortDescription, ...item.keyActivities].join(' ').toLowerCase();
    return words.every(word => text.includes(word));
  });

  const groups = new Map<string, ServiceItem[]>();
  if (directory.current?.id === 'switchgear' && !directory.query.trim()) {
    for (const row of filteredServices) {
      const label = row.categoryLabel.trim() || 'General switchgear tests';
      if (!groups.has(label)) groups.set(label, []);
      groups.get(label)?.push(row);
    }
  }
  function listing(service: ServiceItem, showScope: boolean) {
    return <article key={service.id} className="service-row">
      {service.imageUrl ? <img src={service.imageUrl} alt={service.imageAlt} loading="lazy"/> :
        <span className="category-icon"><ServiceElectricalIcon name={service.iconName}/></span>}
      <div>
        {!directory.current && <small>{service.categoryLabel}</small>}
        <h3><Link to={'/services/'+service.id}>{service.title}</Link></h3>
        <p>{service.shortDescription}</p>
        {showScope && <ul className="scope-list">
          {service.keyActivities.map((activity,i) => <li key={i}>{activity}</li>)}
        </ul>}
      </div>
      <div className="service-actions">
        <button type="button" aria-label={'Quick view of '+service.title}
          onClick={() => setSelectedService(service)}>Quick view</button>
        <button type="button" onClick={() => onSelectServiceQuote(service.title)}>Request quote <ArrowRight size={15}/></button>
      </div>
    </article>;
  }

  return (
    <section id="services" aria-label="Service directory" className="catalog-section border-b border-slate-200/80">
      <div className="wrap">
        <CatalogStatus status={status} label="services" retry={services.refresh} />
        {status === 'ready' && (SERVICES_LIST.length === 0 ?
          <p role="status">No services are currently listed here. Contact our team for assistance.</p> :
          <CatalogDirectory directory={directory} kind="service" count={filteredServices.length}
            placeholder="Search tests or equipment">
            <div className="service-results">
              {groups.size > 1 ? Array.from(groups, ([label, rows]) => (
                <details key={label} className="asset-group">
                  <summary><span>{label}</span><small>{rows.length} {rows.length === 1 ? 'service' : 'services'}</small>
                    <ChevronDown size={18} aria-hidden="true"/></summary>
                  {rows.map(row => listing(row, rows.length === 1))}
                </details>
              )) : filteredServices.map(row => listing(row, filteredServices.length === 1))}
            </div>
          </CatalogDirectory>)}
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
