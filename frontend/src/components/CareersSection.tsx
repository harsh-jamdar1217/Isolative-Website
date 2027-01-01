import { SubmissionForm } from './SubmissionForm';
import { CatalogStatus } from './CatalogStatus';
import { openings, useCatalog } from '../data/catalog';
import { useSite } from '../data/site';
import { Modal } from '../components/Modal';
import React, { useState } from 'react';
import { ArrowRight, X, CheckCircle2, Mail, BriefcaseBusiness } from 'lucide-react';
import { CareerOpening } from '../data/companyData';
export const CareersSection: React.FC = () => {
  const { CAREER_OPENINGS: localJobs, SITE_CONFIG, PAGE_TEXT: { CareersSection: copy } } = useSite();
  const { items: CAREER_OPENINGS, status } = useCatalog(openings, localJobs);
  const [selection, setActiveVacancy] = useState<CareerOpening | null>(null);
  const activeVacancy = CAREER_OPENINGS.find(row => row.id === selection?.id);
  const recipient = SITE_CONFIG.contact.emailHr || SITE_CONFIG.contact.emailPrimary;

  if (status === 'ready' && !CAREER_OPENINGS.length) return (
    <section id="careers" className="catalog-section border-b border-slate-200/80">
      <div className="wrap hiring-status">
        <span className="category-icon"><BriefcaseBusiness aria-hidden="true" size={26}/></span>
        <div>
          <h2>Current vacancies</h2>
          <p role="status">{copy.There_are_no_open_positions}</p>
        </div>
        <a className="action action-orange" href={'mailto:' + recipient + '?subject=Careers%20enquiry'}>
          <Mail aria-hidden="true" size={18}/>Contact HR
        </a>
      </div>
    </section>
  );
  return (
    <section id="careers" className="catalog-section border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="catalog-head">
          <h2>Open positions</h2>
          {status === 'ready' && <p>Choose a role to review its responsibilities and apply.</p>}
        </div>

        <CatalogStatus status={status} label="job openings" retry={openings.refresh} />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {CAREER_OPENINGS.map((job, idx) => (
            <article
              key={job.id}
              className="group bg-[#F8FAFC] hover:bg-white rounded-xl border border-slate-200/90 hover:border-[#EA5B25]/50 p-6 sm:p-7 flex flex-col justify-between transition-all duration-150"
            >
              <div>
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 mb-3">
                  <span className="font-mono-tabular font-semibold text-[#A5370C]">{String(idx + 1).padStart(2, '0')}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-[#234075]">{job.employmentType}</span>
                  <span aria-hidden="true">·</span>
                  <span>{job.location}</span>
                </div>

                <h3 className="text-xl font-bold text-[#0F172A] group-hover:text-[#234075] transition-colors mb-2">
                  {job.position}
                </h3>

                <p className="text-xs font-medium text-slate-600 mb-3.5 pb-3.5 border-b border-slate-200/80">
                  <strong className="text-slate-800">{copy.Experience}</strong> {job.experience}
                </p>

                <p className="text-sm text-slate-600 leading-relaxed mb-6">
                  {job.shortDescription}
                </p>
              </div>

              <div className="pt-4 border-t border-slate-200/60 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setActiveVacancy(job)}
                  aria-label={copy.Apply_Now + ' for ' + job.position}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#A5370C] hover:text-[#9A3412] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{copy.Apply_Now}</span>
                  <ArrowRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5" />
                </button>

                <span className="text-xs text-slate-600">{copy.Open_Role}</span>
              </div>
            </article>
          ))}
        </div>

        <p className="mt-8 text-sm text-slate-600">Questions about a role? Email HR at{' '}
          <a className="underline underline-offset-4 font-semibold text-[#234075] break-all" href={'mailto:' + recipient}>{recipient}</a>.
        </p>
      </div>

      {activeVacancy && (
        <Modal label={copy.Job_application} onClose={() => { setActiveVacancy(null); }}>
          <div
            className="bg-white rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 border border-slate-200 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <p className="text-xs font-mono-tabular text-[#A5370C]">
                  {activeVacancy.employmentType} {copy.nbspnbsp} {activeVacancy.location}
                </p>
                <h3 id="career-modal-title" className="text-xl sm:text-2xl font-bold text-[#0F172A] mt-0.5">{copy.Apply_for} {activeVacancy.position}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => { setActiveVacancy(null); }}
                className="p-2 rounded-lg text-slate-600 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                aria-label={copy.Close_application_modal}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-[#F8FAFC] rounded-xl p-4 border border-slate-200/80 mb-6">
              <p className="text-xs font-semibold text-[#234075] uppercase tracking-wider mb-2">{copy.Role_Responsibilities}</p>
              <ul className="space-y-1.5">
                {activeVacancy.keyResponsibilities.map((resp, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-xs sm:text-sm text-slate-700">
                    <CheckCircle2 className="w-4 h-4 text-[#A5370C] shrink-0 mt-0.5" />
                    <span>{resp}</span>
                  </li>
                ))}
              </ul>
            </div>

            <SubmissionForm application catalogId={activeVacancy.id} topic={activeVacancy.position}
              recipient={recipient}>
              <label htmlFor="position" className="block text-sm font-bold text-[#234075]">Position</label>
              <select id="position" className="mt-2 w-full rounded-lg border border-slate-300 p-3 text-sm"
                value={activeVacancy.id} onChange={e => setActiveVacancy(CAREER_OPENINGS.find(role => role.id === e.target.value) || null)}>
                {CAREER_OPENINGS.map(role => <option key={role.id} value={role.id}>{role.position}</option>)}
              </select>
            </SubmissionForm>
          </div>
        </Modal>
      )}
    </section>
  );
};
