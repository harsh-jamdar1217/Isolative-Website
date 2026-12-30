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
  const phrase = placeholder(value);
  return phrase ? 'Replace “' + phrase + '” before publishing.' : '';
}
