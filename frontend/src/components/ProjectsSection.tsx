import { CatalogDirectory, useDirectory } from './CatalogDirectory';
import { useSite } from '../data/site';
import { Modal } from '../components/Modal';
import React, { useState, useMemo } from 'react';
import {
  MapPin,
  Zap,
  ArrowRight,
  X,
  ArrowUpDown,
  ChevronUp,
  ChevronDown,
} from 'lucide-react';
import { ProjectItem, PublicProjectCategoryTab, getNormalizedCapacity } from '../data/companyData';

interface ProjectsSectionProps {
  onEnquireSimilarProject: (scopeTitle: string) => void;
}

type SortField = 'srNo' | 'name' | 'location' | 'capacity';
type SortOrder = 'asc' | 'desc';

export const ProjectsSection: React.FC<ProjectsSectionProps> = ({
  onEnquireSimilarProject,
}) => {
  const { CATEGORY_INTRO_CONFIG, PROJECTS_LIST, PAGE_TEXT: { ProjectsSection: copy } } = useSite();
  const directory = useDirectory(Object.values(CATEGORY_INTRO_CONFIG).map(group => {
    const rows = PROJECTS_LIST.filter(item => item.category === group.id);
    return {
      id: group.id, label: group.tabLabel, count: rows.length,
      image: rows.find(row => row.imageUrl)?.imageUrl || group.image,
    };
  }));
  const activeTab = (directory.current?.id || 'all') as PublicProjectCategoryTab;
  const searchQuery = directory.query.trim();
  const [sortField, setSortField] = useState<SortField>('capacity');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
  const [selection, setSelectedProject] = useState<ProjectItem | null>(null);
  const selectedProject = PROJECTS_LIST.find(row => row.id === selection?.id);

  // Filter projects by category and search
  const filteredProjects = useMemo(() => {
    return PROJECTS_LIST.filter((project) => {
      // Category tab match
      const matchesCategory =
        activeTab === 'all' ? true : project.category === activeTab;
      if (!matchesCategory) return false;

      // Search match
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      const inName = project.projectName.toLowerCase().includes(q);
      const inLocation = project.location.toLowerCase().includes(q);
      const inCapVolt = project.capacityOrVoltage.toLowerCase().includes(q);
      const inScope = project.scopeOfWork.toLowerCase().includes(q);
      const inClient = project.client?.toLowerCase().includes(q) || false;
      const inAssoc = project.associatedCompany?.toLowerCase().includes(q) || false;

      return inName || inLocation || inCapVolt || inScope || inClient || inAssoc;
    });
  }, [activeTab, searchQuery, PROJECTS_LIST]);

  // Sort projects
  const sortedProjects = useMemo(() => {
    return [...filteredProjects].sort((a, b) => {
      if (sortField === 'name') {
        const cmp = a.projectName.localeCompare(b.projectName);
        return sortOrder === 'asc' ? cmp : -cmp;
      }
      if (sortField === 'location') {
        const cmp = a.location.localeCompare(b.location);
        return sortOrder === 'asc' ? cmp : -cmp;
      }
      if (sortField === 'capacity') {
        const capA = getNormalizedCapacity(a);
        const capB = getNormalizedCapacity(b);

        if (capA !== null && capB === null) return sortOrder === 'asc' ? 1 : -1;
        if (capA === null && capB !== null) return sortOrder === 'asc' ? -1 : 1;
        if (capA !== null && capB !== null && capA !== capB) {
          return sortOrder === 'asc' ? capA - capB : capB - capA;
        }
        return a.projectName.localeCompare(b.projectName);
      }
      // default / srNo: keep original dataset order
      return 0;
    });
  }, [filteredProjects, sortField, sortOrder]);

  const handleHeaderSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder(field === 'capacity' ? 'desc' : 'asc');
    }
  };

  const currentCategoryIntro = CATEGORY_INTRO_CONFIG[activeTab];

  return (
    <section
      id="projects"
      aria-label="Project portfolio"
      className="catalog-section border-b border-slate-200/80"
    >
      <div className="wrap">
        <CatalogDirectory directory={directory} kind="project" count={sortedProjects.length}
          placeholder={copy.Search_project_location_capacity}>
          {directory.current && <details className="project-intro">
            <summary>Scope of work</summary>
            <p>{currentCategoryIntro.description}</p>
            <ul className="scope-list">
              {currentCategoryIntro.highlights.map(highlight => <li key={highlight}>{highlight}</li>)}
            </ul>
          </details>}
          <div className="flex items-center justify-between gap-2 flex-wrap mb-4">
            <h3 className="text-xl text-[#143559] font-bold">{copy.Project_List}</h3>
              {/* Sort Order Selector */}
              <div className="flex items-center gap-2 shrink-0">
                <label htmlFor="project-sort-select" className="text-xs font-medium text-slate-500 whitespace-nowrap">{copy.Sort}</label>
                <select
                  id="project-sort-select"
                  value={`${sortField}-${sortOrder}`}
                  onChange={(e) => {
                    const [f, o] = e.target.value.split('-') as [SortField, SortOrder];
                    setSortField(f);
                    setSortOrder(o);
                  }}
                  className="text-xs font-semibold bg-white border border-slate-200 rounded-lg px-2.5 py-2 text-[#234075] focus:outline-none focus:border-[#234075]"
                >
                  <option value="capacity-desc">{copy.Capacity_High_to_Low}</option>
                  <option value="capacity-asc">{copy.Capacity_Low_to_High}</option>
                  <option value="name-asc">{copy.Project_Name_A_to_Z}</option>
                  <option value="name-desc">{copy.Project_Name_Z_to_A}</option>
                  <option value="location-asc">{copy.Location_A_to_Z}</option>
                </select>
              </div>
            </div>
          <div className="project-results">
              <table aria-label="Projects" className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#234075] text-white text-xs font-bold uppercase tracking-wider">
                    <th scope="col" className="py-3.5 px-4 w-16 text-center">{copy.Sr_No}</th>
                    <th
                      scope="col"
                      className="py-3.5 px-4 cursor-pointer hover:bg-[#1a315b] transition-colors select-none"
                      onClick={() => handleHeaderSort('name')}
                    >
                      <div className="flex items-center gap-1.5">
                        <span>{copy.Project_Name}</span>
                        {sortField === 'name' ? (
                          sortOrder === 'asc' ? (
                            <ChevronUp className="w-3.5 h-3.5 text-[#2DD4BF]" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5 text-[#2DD4BF]" />
                          )
                        ) : (
                          <ArrowUpDown className="w-3 h-3 text-white/50" />
                        )}
                      </div>
                    </th>
                    <th
                      scope="col"
                      className="py-3.5 px-4 cursor-pointer hover:bg-[#1a315b] transition-colors select-none"
                      onClick={() => handleHeaderSort('location')}
                    >
                      <div className="flex items-center gap-1.5">
                        <span>{copy.Location}</span>
                        {sortField === 'location' ? (
                          sortOrder === 'asc' ? (
                            <ChevronUp className="w-3.5 h-3.5 text-[#2DD4BF]" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5 text-[#2DD4BF]" />
                          )
                        ) : (
                          <ArrowUpDown className="w-3 h-3 text-white/50" />
                        )}
                      </div>
                    </th>
                    <th
                      scope="col"
                      className="py-3.5 px-4 cursor-pointer hover:bg-[#1a315b] transition-colors select-none"
                      onClick={() => handleHeaderSort('capacity')}
                    >
                      <div className="flex items-center gap-1.5">
                        <span>{copy.Capacity_Voltage}</span>
                        {sortField === 'capacity' ? (
                          sortOrder === 'asc' ? (
                            <ChevronUp className="w-3.5 h-3.5 text-[#2DD4BF]" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5 text-[#2DD4BF]" />
                          )
                        ) : (
                          <ArrowUpDown className="w-3 h-3 text-white/50" />
                        )}
                      </div>
                    </th>
                    <th scope="col" className="py-3.5 px-4 max-w-xs">{copy.Scope_of_Work}</th>
                    <th scope="col" className="py-3.5 px-4 w-28 text-center">{copy.View}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                  {sortedProjects.map((project, index) => {
                      const srNumber = String(index + 1).padStart(2, '0');

                      return (
                        <tr
                          key={project.id}
                          className="hover:bg-slate-50/90 transition-colors group"
                        >
                          {/* Sr. No. */}
                          <td className="py-4 px-4 text-center font-mono font-semibold text-slate-500">
                            {srNumber}
                          </td>

                          {/* Project Name */}
                          <td className="py-4 px-4 font-semibold text-[#0F172A] group-hover:text-[#234075] transition-colors">
                            <div className="space-y-1">
                              <span className="block">{project.projectName}</span>
                              {project.associatedCompany && (
                                <span className="inline-block text-[11px] font-normal text-slate-500">{copy.Assoc} {project.associatedCompany}
                                </span>
                              )}
                              {project.client && (
                                <span className="inline-block text-[11px] font-normal text-[#09645E]">{copy.Client} {project.client}
                                </span>
                              )}
                            </div>
                          </td>

                          {/* Location */}
                          <td className="py-4 px-4 text-slate-600 whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              <MapPin className="w-3.5 h-3.5 text-[#A5370C] shrink-0" />
                              <span>{project.location}</span>
                            </div>
                          </td>

                          {/* Capacity / Voltage */}
                          <td className="py-4 px-4 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 text-[#234075] text-xs font-bold border border-slate-200">
                              <Zap className="w-3 h-3 text-[#A5370C] shrink-0" />
                              <span>{project.capacityOrVoltage}</span>
                            </span>
                          </td>

                          {/* Scope of Work */}
                          <td className="py-4 px-4 text-slate-600 max-w-xs text-xs leading-relaxed">
                            <span className="line-clamp-2" title={project.scopeOfWork}>
                              {project.scopeOfWork}
                            </span>
                          </td>

                          {/* View Link / Button */}
                          <td className="py-4 px-4 text-center whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setSelectedProject(project)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#234075] hover:text-white bg-blue-50 hover:bg-[#234075] transition-colors cursor-pointer border border-blue-200/80 shadow-2xs"
                            >
                              <span>{copy.View_Details}</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  }
                </tbody>
              </table>
          </div>
        </CatalogDirectory>
      </div>

      {/* Project Scope Detail Modal (Verified Details Only — No False Information) */}
      {selectedProject && (
        <Modal label={copy.Project_details} onClose={() => setSelectedProject(null)}>
          <div
            className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-slate-200 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="p-6 bg-gradient-to-r from-[#0B1528] to-[#234075] text-white relative">
              <button
                type="button"
                onClick={() => setSelectedProject(null)}
                className="absolute top-4 right-4 p-2 rounded-lg bg-white/10 text-white hover:bg-white/20 transition-colors cursor-pointer"
                aria-label={copy.Close_project_details}
              >
                <X className="w-5 h-5" />
              </button>

              <div className="space-y-2 pr-8">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/15 text-[#2DD4BF] text-xs font-bold uppercase tracking-wider border border-white/20">
                  {selectedProject.categoryLabel}
                </span>
                <h3
                  id="project-modal-title"
                  className="text-xl sm:text-2xl font-bold text-white leading-tight"
                >
                  {selectedProject.projectName}
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#A5370C] shrink-0" />
                  <span>{selectedProject.location}</span>
                </p>
              </div>
            </div>

            {/* Modal Body: Verified Specifications */}
            <div className="p-6 sm:p-8 space-y-6">
              {selectedProject.imageUrl && <img className="w-full max-h-80 object-contain rounded-xl" src={selectedProject.imageUrl} alt={selectedProject.imageAlt||selectedProject.projectName}/>}
              {/* Technical Parameters Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 p-4 bg-slate-50 rounded-xl border border-slate-200/80 text-xs">
                <div>
                  <span className="text-slate-500 block text-[11px] font-medium">{copy.Capacity_Voltage}</span>
                  <span className="text-sm font-bold text-[#234075]">
                    {selectedProject.capacityOrVoltage}
                  </span>
                </div>

                <div>
                  <span className="text-slate-500 block text-[11px] font-medium">{copy.Location}</span>
                  <span className="text-sm font-semibold text-slate-800">
                    {selectedProject.location}
                  </span>
                </div>

                <div>
                  <span className="text-slate-500 block text-[11px] font-medium">{copy.Capacity_MW_MVA}</span>
                  <span className="text-sm font-semibold text-slate-800">
                    {selectedProject.capacity || 'Not specified'}
                  </span>
                </div>

                <div>
                  <span className="text-slate-500 block text-[11px] font-medium">{copy.Voltage_Rating}</span>
                  <span className="text-sm font-semibold text-slate-800">
                    {selectedProject.voltageLevel || 'Not specified'}
                  </span>
                </div>

                {(selectedProject.client || selectedProject.associatedCompany) && <div className="sm:col-span-2 pt-2 border-t border-slate-200/70">
                  <span className="text-slate-500 block text-[11px] font-medium">{copy.Client_Associated_Contractor}</span>
                  <span className="text-sm font-semibold text-[#0F172A]">
                    {selectedProject.client ? (
                      <span>{copy.Client} {selectedProject.client}</span>
                    ) : (
                      <span>{copy.Associated_Firm} {selectedProject.associatedCompany}</span>
                    )}
                  </span>
                </div>}
              </div>

              {/* Scope of Work */}
              <div>
                <h4 className="text-xs font-bold text-[#234075] uppercase tracking-wider mb-2">{copy.Scope_of_Work}</h4>
                <div className="p-4 rounded-xl bg-teal-50/60 border border-teal-100 text-xs sm:text-sm text-slate-700 leading-relaxed">
                  {selectedProject.scopeOfWork}
                </div>
              </div>

              {/* Additional Verified Information */}
              {selectedProject.availableDetails && (
                <div>
                  <h4 className="text-xs font-bold text-[#234075] uppercase tracking-wider mb-2">{copy.Technical_Verification_Details}</h4>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {selectedProject.availableDetails}
                  </p>
                </div>
              )}

              {/* Modal Actions */}
              <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setSelectedProject(null)}
                  className="px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                >{copy.Close}</button>
                <button
                  type="button"
                  onClick={() => {
                    const title = selectedProject.projectName;
                    setSelectedProject(null);
                    onEnquireSimilarProject(`Project Testing: ${title}`);
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#C2410C] hover:bg-[#9A3412] rounded-lg transition-colors whitespace-nowrap cursor-pointer shadow-xs"
                >
                  <span>{copy.Enquire_For_This_Scope}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
};
