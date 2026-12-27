import { EntryStatus } from '../components/EntryStatus';
import { useSite } from '../data/site';
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { ProjectsSection } from '../components/ProjectsSection';


export const ProjectsPage: React.FC = () => {
  const { PROJECTS_LIST, PAGE_TEXT: { ProjectsPage: copy }, PAGE_IMAGES: { projectsHeroBg } } = useSite();
  const navigate = useNavigate();


  const handleEnquireProject = (scopeTitle?: string) => {
    const service = scopeTitle || 'Substation Testing & Commissioning';
    navigate(`/contact?service=${encodeURIComponent(service)}`);
  };

  return (
    <div>
      {/* Dedicated Page Header with Breadcrumbs & Golden-Hour Infrastructure Background */}
      <PageHeader
        title={copy.Our_Projects_amp_Track_Record}
        subtitle={copy.Explore_electrical_testing_projects_by}
        breadcrumbCurrent={copy.Our_Projects}
        kicker={copy.Demonstrated_Field_Reliability}
        backgroundImage={projectsHeroBg}
      />

      {PROJECTS_LIST.length?<ProjectsSection onEnquireSimilarProject={handleEnquireProject} />:<EntryStatus section="projects"/>}

      {/* Bottom Project Consultation Banner */}
      <section className="bg-gradient-to-r from-[#0B1528] to-[#16294C] text-white py-16 px-4">
        <div className="max-w-4xl mx-auto text-center space-y-4">
          <p className="text-xs font-semibold text-[#EB962A] tracking-wider uppercase">{copy.Turnkey_PreCommissioning_amp_Testing_Support}</p>
          <h2 className="text-2xl sm:text-3xl font-bold">{copy.Planning_a_Substation_Solar_Park}</h2>
          <p className="text-slate-300 text-sm sm:text-base leading-relaxed max-w-2xl mx-auto">{copy.Our_certified_testing_teams_mobilize}</p>
          <div className="pt-2 flex flex-wrap justify-center gap-4">
            <button
              type="button"
              onClick={() => handleEnquireProject('Substation Testing & Commissioning')}
              className="px-6 py-3 text-sm font-semibold text-white bg-[#C2410C] hover:bg-[#9A3412] rounded-lg transition-colors cursor-pointer shadow-xs inline-flex items-center gap-2"
            >
              <span>{copy.Enquire_For_Your_Project}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
