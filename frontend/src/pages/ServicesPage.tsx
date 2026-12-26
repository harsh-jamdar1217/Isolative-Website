import { useSite } from '../data/site';
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../components/PageHeader';
import { ServicesSection } from '../components/ServicesSection';


export const ServicesPage: React.FC = () => {
  const { PAGE_TEXT: { ServicesPage: copy }, PAGE_IMAGES: { servicesHeroSubstation } } = useSite();
  const navigate = useNavigate();


  const handleRequestQuote = (serviceName?: string) => {
    if (serviceName) {
      navigate(`/contact?service=${encodeURIComponent(serviceName)}`);
    } else {
      navigate('/contact');
    }
  };

  return (
    <div>
      {/* Dedicated Page Header with Breadcrumbs & Golden Hour Substation Background */}
      <PageHeader
        title={copy.Our_Electrical_Testing_Services}
        subtitle={copy.Find_transformer_switchgear_protection_relay}
        breadcrumbCurrent={copy.Our_Services}
        kicker={copy.Comprehensive_Engineering_Capabilities}
        backgroundImage={servicesHeroSubstation}
      />

      <ServicesSection
        onSelectServiceQuote={(serviceName) => handleRequestQuote(serviceName)}
      />

      {/* Bottom Service Consultation CTA */}
      <section
        id="custom-scope-section"
        className="bg-gradient-to-r from-[#0B1528] to-[#16294C] text-white py-16 px-4"
      >
        <div className="max-w-4xl mx-auto text-center space-y-4">
          <p className="text-xs font-semibold text-[#EB962A] tracking-wider uppercase">{copy.Custom_Test_Protocols_amp_Turnkey}</p>
          <h2 className="text-2xl sm:text-3xl font-bold">{copy.Do_You_Have_a_Specific}</h2>
          <p className="text-slate-300 text-sm sm:text-base leading-relaxed max-w-2xl mx-auto">{copy.Our_engineers_can_execute_tailormade}</p>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => handleRequestQuote()}
              className="px-6 py-3 text-sm font-semibold text-white bg-[#C2410C] hover:bg-[#9A3412] rounded-lg transition-colors cursor-pointer shadow-xs"
            >{copy.Discuss_Scope_With_Our_Engineers}</button>
          </div>
        </div>
      </section>
    </div>
  );
};
