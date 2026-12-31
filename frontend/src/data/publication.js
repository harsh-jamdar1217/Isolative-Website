// Shared by the staff review and the anonymous hosted build check.
export function publicationRequirements(hasService, needsProfile, hasProfile) {
  const issues = [];
  if (!hasService) issues.push('Publish at least one approved service in Services.');
  if (needsProfile && !hasProfile) issues.push('Review and save Company details in the staff portal.');
  return issues;
}

// Flag editing notes and two unconditional performance promises from the original drafts.
function placeholder(value) {
  if (typeof value === 'string') {
    return value.match(/\b(lorem ipsum|guarantee that protection CTs do not saturate|guarantees that protection relays clear system faults|update imageUrl|update with the exact|will be updated soon|upon client verification|coming soon|to be confirmed)\b/i)?.[0];
  }
  if (value && typeof value === 'object') {
    for (const item of Object.values(value)) {
      const found = placeholder(item);
      if (found) return found;
    }
  }
}

export function publicationError(value) {
  // Check the test name and activity list only. Free text can legitimately compare CTs and PTs.
  if (value?.category === 'switchgear') {
    const group = value.category_label ?? value.categoryLabel ?? '';
    const activities = value.key_activities ?? value.keyActivities;
    const tests = [value.title, ...(Array.isArray(activities) ? activities : [])];
    if ((value.id === 'potential-transformer-testing' || /^potential transformers?\b/i.test(group)) &&
        tests.some(text => /\bcurrent\s+ratio\s+test\b/i.test(text))) {
      return 'Use Voltage Ratio Test for potential transformers.';
    }
    if ((value.id === 'ct-ratio-polarity' || /^current transformers?\b/i.test(group)) &&
        tests.some(text => /\bvoltage\s+ratio\s+test\b/i.test(text))) {
      return 'Use Current Ratio Test for current transformers.';
    }
  }
  const phrase = placeholder(value);
  return phrase ? 'Replace “' + phrase + '” before publishing.' : '';
}

// Missing counts mean the site uses the bundled library. A hosted zero is intentional.
export function directoryVisible(path, counts) {
  const section = { '/projects': 'project', '/industries': 'industry', '/equipment': 'equipment' }[path];
  return !section || counts[section] !== 0;
}
