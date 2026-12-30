import { EntryStatus } from '../components/EntryStatus';
import { useSite } from '../data/site';
import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Zap,
  ArrowRight,
  CheckCircle2,
  PhoneCall,
  Layers,
} from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { IndustryItem } from '../data/companyData';





export const IndustriesPage: React.FC = () => {
  const { INDUSTRIES_LIST, SITE_CONFIG, PAGE_TEXT: { IndustriesPage: copy }, PAGE_IMAGES: { industriesHeroPanoramic } } = useSite();
  const navigate = useNavigate();
  const [filter, setSelectedIndustry] = useState<string>('all');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});


  const handleEnquireIndustry = (industryName: string) => {
    navigate(`/contact?industry=${encodeURIComponent(industryName)}`);
  };

  const selectedIndustry = INDUSTRIES_LIST.some(item => item.id === filter) ? filter : 'all';
  const filteredIndustries =
    selectedIndustry === 'all'
      ? INDUSTRIES_LIST
      : INDUSTRIES_LIST.filter((item) => item.id === selectedIndustry);

  return (
    <div className="bg-[#F8FAFC]">
      {/* 1. Page Header with Breadcrumbs and Corporate Branding & Panoramic Multi-Industry Background */}
      <PageHeader
        title={copy.Industries_We_Serve}
        subtitle={copy.Explore_testing_and_commissioning_work}
        breadcrumbCurrent={copy.Industries}
        kicker={copy.Isolative_Electricals_Private_Limited}
        backgroundImage={industriesHeroPanoramic}
      />

      {/* 2. Executive Corporate Introduction Banner */}
      {INDUSTRIES_LIST.length?<section className="wrap catalog-section">
        <div className="catalog-head">
          <h2>Industry sectors</h2>
          <span>{filteredIndustries.length} of {INDUSTRIES_LIST.length} sectors</span>
        </div>
        <div className="catalog-tabs mb-8">
            <button
              type="button"
              aria-pressed={selectedIndustry === 'all'} onClick={() => setSelectedIndustry('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedIndustry === 'all'
                  ? 'bg-[#234075] text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-600 hover:text-slate-900 hover:bg-slate-200'
              }`}
            >{copy.All_Sectors}</button>
            {INDUSTRIES_LIST.map((ind) => (
              <button
                key={ind.id} aria-pressed={selectedIndustry === ind.id}
                type="button"
                onClick={() => setSelectedIndustry(ind.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedIndustry === ind.id
                    ? 'bg-[#234075] text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-600 hover:text-slate-900 hover:bg-slate-200'
                }`}
              >
                {ind.name}
              </button>
            ))}
        </div>
        {/* Responsive 2-Column Grid: exactly 2 cards per row on desktop and tablet (4 rows total), 1 card on mobile */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
          {filteredIndustries.map((industry: IndustryItem, index: number) => {
            const hasFailed = failedImages[industry.image];
            const imageSrc = industry.image;

            return (
              <article
                key={industry.id}
                className="group bg-white rounded-2xl border border-slate-200/90 hover:border-[#0D9488]/50 shadow-xs hover:shadow-lg hover:-translate-y-1 transition-all duration-300 flex flex-col overflow-hidden h-full"
              >
                {/* 16:9 Image Display Prominently at Top of Card */}
                <div className="relative aspect-video w-full overflow-hidden bg-slate-900 border-b border-slate-100">
                  {!hasFailed ? (
                    <img
                      src={imageSrc}
                      alt={industry.imageAlt || `${industry.name} - Isolative Electricals testing and commissioning`}
                      loading={index < 3 ? 'eager' : 'lazy'}
                      decoding="async"
                      onError={() =>
                        setFailedImages((prev) => ({ ...prev, [industry.image]: true }))
                      }
                      className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500 ease-out"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#0B1528] to-[#234075] text-white">
                      <Zap className="w-8 h-8 text-[#09645E] mb-2" />
                      <span className="text-base font-semibold">{industry.name}</span>
                    </div>
                  )}

                  {/* Gradient Scrim for subtle contrast */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/20 pointer-events-none" />

                  {/* Subtle navy-blue overlay on hover keeping photo clearly visible */}
                  <div className="absolute inset-0 bg-[#0B1528]/25 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />

                  {/* Number & Voltage Scope Tag on Image Corner (White text on image background) */}
                  <div className="absolute top-3 left-3 flex items-center gap-1.5">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold font-mono text-white bg-[#0B1528]/85 backdrop-blur-md rounded-md border border-white/20 shadow-xs">
                      <span className="text-[#09645E]">{industry.number || `0${index + 1}`}</span>
                      <span className="text-white/40">|</span>
                      <span className="text-slate-100 truncate max-w-[150px]">{industry.voltageLevels.split('&')[0].trim()}</span>
                    </span>
                  </div>

                  {/* Orange/Yellow SECTOR FOCUS Tag on Image */}
                  <div className="absolute bottom-2.5 right-3">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[10px] font-bold uppercase tracking-wider text-[#EB962A] bg-[#0B1528]/85 backdrop-blur-xs border border-[#EB962A]/30 shadow-xs">
                      <Layers className="w-3.5 h-3.5 text-[#EB962A]" />
                      <span>{copy.SECTOR_FOCUS}</span>
                    </span>
                  </div>
                </div>

                {/* Card Body - White description area with navy-blue heading */}
                <div className="p-6 flex-1 flex flex-col justify-between space-y-5 bg-white">
                  <div className="space-y-3">
                    {/* Header: Orange/Yellow Sector Focus & Subtitle */}
                    <div>
                      <div className="flex items-center gap-2 mb-1.5">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#9A460E]">{copy.SECTOR_FOCUS}</span>
                        <span className="text-slate-300">·</span>
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#09645E] truncate max-w-[200px]">
                          {industry.tagline}
                        </span>
                      </div>
                      {/* Navy-Blue Heading */}
                      <h3 className="text-xl font-bold tracking-tight text-[#234075] hover:text-[#16294C] transition-colors leading-snug">
                        {industry.name}
                      </h3>
                    </div>

                    {/* Exact Description in White Description Area */}
                    <p className="text-sm text-slate-700 leading-relaxed text-justify sm:text-left">
                      {industry.description}
                    </p>

                    {/* Voltage Scope Row */}
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 font-mono">
                      <span className="font-semibold text-slate-700">{copy.Voltage_Range}</span>
                      <span className="text-[#234075] font-semibold">{industry.voltageLevels}</span>
                    </div>

                    {/* Equipment Tested */}
                    <div className="space-y-1.5 pt-1">
                      <p className="text-[11px] font-bold text-slate-800 uppercase tracking-wider">{copy.Key_Equipment_Tested}</p>
                      <div className="flex flex-wrap gap-x-2 gap-y-1 text-xs text-slate-500">
                        {industry.equipmentTested.map((eq, i) => (
                          <span key={i} className="inline-flex items-center">
                            <span className="text-slate-700 font-medium">{eq}</span>
                            {i < industry.equipmentTested.length - 1 && (
                              <span className="ml-2 text-slate-300" aria-hidden="true">
                                ·
                              </span>
                            )}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Card Action Link & Button */}
                  <div className="pt-4 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => handleEnquireIndustry(industry.name)}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold text-white bg-[#234075] hover:bg-[#1a3159] active:bg-[#12223f] transition-colors cursor-pointer group/btn focus-visible:outline-2 focus-visible:outline-[#EA5B25]"
                    >
                      <span>{copy.Request_Quotation_for} {industry.name}</span>
                      <ArrowRight className="w-3.5 h-3.5 group-hover/btn:translate-x-0.5 transition-transform text-[#EB962A]" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>:<EntryStatus section="industries"/>}

      {/* 5. Comprehensive Cross-Sector Callout Section */}
      <section className="bg-gradient-to-br from-[#0B1528] via-[#10203D] to-[#0B1528] text-white py-16 sm:py-20 relative overflow-hidden border-t border-slate-800">
        <div
          className="absolute inset-0 opacity-10 pointer-events-none"
          style={{
            backgroundImage: `radial-gradient(rgba(234, 91, 37, 0.4) 1px, transparent 1px)`,
            backgroundSize: '24px 24px',
          }}
          aria-hidden="true"
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-8 space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-teal-200 uppercase tracking-wider">
                <Zap className="w-4 h-4 text-[#A5370C]" />
                <span>{copy.Statutory_Testing_Commissioning_Experts}</span>
              </div>
              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-white leading-tight">{copy.Planning_an_Electrical_Testing_or}</h2>
              <p className="text-base text-slate-300 leading-relaxed max-w-2xl">{copy.Our_certified_testing_engineers_bring}</p>

              <div className="pt-2 flex flex-wrap gap-4 text-xs sm:text-sm text-slate-300">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-teal-200" />
                  <span>{copy.Prompt_OnSite_Mobilization_Across_India}</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-teal-200" />
                  <span>{copy.CEIG_Inspection_Assistance_amp_NABL}</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col gap-3.5 justify-center">
              <Link
                to="/contact?request=quote"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-semibold text-white bg-[#C2410C] hover:bg-[#9A3412] rounded-lg transition-colors shadow-xs"
              >
                <span>{copy.Request_Technical_Proposal}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/services"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-semibold text-white bg-white/10 hover:bg-white/15 border border-white/20 rounded-lg transition-colors"
              >
                <span>{copy.Explore_Testing_Services}</span>
              </Link>
              <a
                href={`tel:${SITE_CONFIG.contact.phonePrimary.replace(/\s+/g, "")}`}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-slate-300 hover:text-white transition-colors"
              >
                <PhoneCall className="w-3.5 h-3.5 text-[#EB962A]" />
                <span>{copy.Immediate_Inquiry} {SITE_CONFIG.contact.phonePrimary}</span>
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
