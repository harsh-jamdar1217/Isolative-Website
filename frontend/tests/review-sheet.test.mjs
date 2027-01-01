import test from 'node:test';
import assert from 'node:assert/strict';
import { reviewSheet } from '../src/admin/reviewSheet.js';

test('review export limits fields, quotes text and keeps formula-like values inert', () => {
  const sheet = reviewSheet([{
    section: 'project', label:'Projects', title:'\t=SUM(1,2)', issue:'', row:{
      id:'sample', revision:4, token:'private-test', data:{
        location:'Satara, India', capacity:'10 MVA', voltageLevel:'Not specified',
        scopeOfWork:'Sample "one"\nSecond line', email:'private-inbox',
      },
    },
  }]);
  assert.ok(sheet.startsWith('\uFEFF'));
  assert.equal(sheet.trim().split('\r\n').length, 2);
  assert.ok(sheet.includes('"' + "'=SUM(1,2)" + '"'));
  assert.ok(sheet.includes('Sample ""one"" Second line'));
  assert.match(sheet, /Confirm missing voltage/);
  assert.doesNotMatch(sheet, /private-/);
});

test('project checks distinguish optional ratings from unrelated text', () => {
  const project = data => reviewSheet([{ section:'project', row:{data} }]);
  assert.match(project({voltageLevel:'11 kV'}), /Confirm missing capacity or/);
  assert.match(project({}), /Confirm missing capacity and voltage/);
  assert.doesNotMatch(project({capacity:'5 MVA', voltageLevel:'33 kV', client:'Not specified'}), /Confirm missing/);
});
