// The browser fallback and first-launch approval check use the same contact fields.
/** @param {typeof import("./site.json").SITE_CONFIG} config */
export function companyProfile({contact, tagline}) {
  return {
    company: contact.company, tagline, address: contact.addressLines.join('\n'), phone: contact.phonePrimary,
    alternate: contact.phoneSecondary, whatsapp: contact.whatsappDisplay, email: contact.emailPrimary,
    hr_email: contact.emailHr, other_email: contact.emailSecondary, maps: contact.mapsUrl, linkedin: contact.linkedInUrl,
    introduction: 'Testing and diagnostics for transformers, switchgear and protection systems across India.',
  };
}
