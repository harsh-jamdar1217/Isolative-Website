// Only include fields used by the listing editor. Never serialize auth, inbox or profile data.
const review = {
  services: ['Scope, ratings and exclusions', ['category_label', 'short_description', 'key_activities']],
  job_openings: ['Confirm hiring is active and HR approves the role', ['location', 'employment_type', 'experience', 'short_description', 'key_responsibilities']],
  project: ['Verify site details, ratings and permission to name the client', ['location', 'client', 'capacity', 'voltageLevel', 'scopeOfWork', 'availableDetails']],
  equipment: ['Check model, ratings, current availability and photo rights', ['manufacturer', 'shortPurpose', 'technicalNotes']],
  industry: ['Check voltage range and references to named companies', ['voltageLevels', 'description', 'featuredProjects']],
  client: ['Obtain permission to use the name and any logo', ['sectorLabel', 'subtitle']],
  banner: ['Confirm wording and photo rights', ['kicker', 'subtitle']],
};

function projectCheck(project) {
  const missing = ['capacity', 'voltageLevel']
    .filter(key => /^(?:not specified)?$/i.test(String(project[key] ?? '').trim()))
    .map(key => key === 'voltageLevel' ? 'voltage' : key);
  return missing.length ? 'Confirm missing ' + missing.join(' and ') + ' or omit it from public copy. ' : '';
}

function cell(value) {
  const text = String(value ?? '').replace(/[\r\n\t]+/g, ' ').trim();
  // Quoting alone does not stop spreadsheet applications from interpreting formulas.
  const prefix = /^[=+@\-]/.test(text) ? "'" : '';
  return '"' + prefix + text.replaceAll('"', '""') + '"';
}

export function reviewSheet(items) {
  const rows = [['Section', 'Listing ID', 'Revision', 'Listing', 'Visibility', 'Details', 'Check before approval',
    'Copy issue', 'Decision', 'Reviewer notes']];
  for (const {section, label, row, title, issue} of items) {
    const [check, fields] = review[section];
    const source = row.data ?? row;
    const details = fields.map(key => source[key]).flat().filter(Boolean).join(' / ');
    const rating = section === 'project' ? projectCheck(source) : '';
    rows.push([label, row.id, row.revision, title, row.published ? 'Published' : 'Draft',
      details, rating + check, issue, '', '']);
  }
  return '\uFEFF' + rows.map(row => row.map(cell).join(',')).join('\r\n') + '\r\n';
}
