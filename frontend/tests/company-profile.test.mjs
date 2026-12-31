import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { publicationError } from '../src/data/publication.js';

const { SERVICES_LIST, SITE_CONFIG } = JSON.parse(readFileSync('src/data/site.json', 'utf8'));
const services = new Map(SERVICES_LIST.map(row => [row.id, row]));

// Company profile pp. 9–10. The company corrected the PT ratio test to voltage.
const scope = {
  transformer: {
    'transformer-tan-delta': ['winding and bushing', 'tan delta'],
    'sfra-dfra-testing': ['sweep frequency response', 'dynamic frequency response'],
    'transformer-testing-commissioning': ['short circuit impedance', 'FRSL', 'neutral floating', 'magnetic balance', 'magnetisation current'],
    'transformer-winding-resistance': ['resistance measurement', 'dynamic winding resistance', 'OLTC scan'],
    'transformer-turns-ratio': ['turns ratio', 'vector group', 'excitation current'],
    'transformer-ir-pi': ['insulation resistance', 'DAR', 'PI'],
  },
  switchgear: {
    'ct-ratio-polarity': ['insulation resistance', 'winding resistance', 'polarity', 'knee point', 'current ratio test', 'tan delta'],
    'potential-transformer-testing': ['insulation resistance', 'winding resistance', 'polarity', 'voltage ratio test', 'tan delta'],
    'circuit-breaker-timing': ['insulation resistance', 'static and dynamic contact resistance', 'timing', 'coil resistance', 'VIDAR'],
    'isolator-testing': ['insulation resistance', 'contact resistance', 'interlock', 'earth switch'],
    'lightning-arrester-testing': ['insulation resistance', 'leakage current', 'capacitance', 'tan delta', 'counter', 'insulator and stack'],
    'coupling-capacitor-testing': ['insulation resistance', 'tan delta'],
    'earth-pit-testing': ['earth resistance'],
    'wave-trap-testing': ['insulation resistance'],
    'bus-post-insulator-testing': ['insulation resistance'],
    'busbar-testing': ['insulation resistance', 'hi-pot', 'contact resistance'],
  },
  protection: { 'protection-relay-testing': ['feeder', 'line protection', 'motor', 'generator', 'transformer', 'busbar'] },
  motors: { 'motor-testing': ['insulation resistance', 'DAR', 'PI', 'tan delta', 'winding resistance', 'AC hi-pot'] },
  generators: { 'generator-testing': ['insulation resistance', 'winding resistance', 'diode continuity'] },
  cables: { 'cable-testing': ['insulation resistance', 'DC hi-pot', 'VLF', 'tan delta'] },
  oil: { 'transformer-oil-testing': ['visual analysis', 'DGA', 'BDV', 'water content', 'tan delta', 'interfacial tension',
    'neutralisation value', 'flash point', 'sediment and sludge', 'fire point', 'kinematic viscosity'] },
};

for (const [group, listings] of Object.entries(scope)) {
  test('profile coverage for ' + group, () => {
    for (const [id, terms] of Object.entries(listings)) {
      const row = services.get(id);
      assert.equal(row?.category, group, id);
      for (const term of terms) {
        const pattern = new RegExp('\\b' + term + '\\b', 'i');
        assert.ok(row.keyActivities.some(item => pattern.test(item)), id + ' missing ' + term);
      }
    }
  });
}

test('bundled listings have distinct IDs and pass individual publication checks', () => {
  assert.equal(services.size, SERVICES_LIST.length);
  for (const row of SERVICES_LIST) assert.equal(publicationError(row), '', row.id);
  assert.ok(SERVICES_LIST.some(row => row.category === 'solar'));
});

test('the contact card and the company profile use consistent defaults', () => {
  const c = SITE_CONFIG.contact;
  assert.equal(c.fullAddress, c.addressLines.join(' '));
  assert.equal(c.whatsappNumber, c.whatsappDisplay.replace(/\D/g, ''));
  assert.deepEqual(c.emails, [c.emailPrimary, c.emailSecondary, c.emailHr].filter(Boolean));
});
