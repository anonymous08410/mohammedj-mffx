'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const scriptFiles = [
  'dashboardApp.js',
  'dataFetcher.js',
  'macroDataProviders.js',
  'extendedDataProviders.js',
  'dataQuality.js',
  'server.js',
  'indicatorExplainers.js',
  'centralBankAnalysis.js'
];

for (const file of scriptFiles) {
  const source = fs.readFileSync(file, 'utf8');
  new vm.Script(source, { filename: file });
}

const html = fs.readFileSync('index.html', 'utf8');
const inlineScripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
  .filter(match => !/\bsrc\s*=/.test(match[1]) && match[2].trim());

assert.ok(inlineScripts.length >= 1, 'index.html should retain its existing inline dashboard scripts');
inlineScripts.forEach((match, index) => {
  new vm.Script(match[2], { filename: 'index.html:inline-script-' + (index + 1) });
});

assert.ok(html.includes('dashboardApp.js'), 'index.html must load the redesigned dashboard UI');
assert.ok(html.includes('dashboardEnhancements.css'), 'index.html must load the dashboard styles');

const app = fs.readFileSync('dashboardApp.js', 'utf8');
[
  "['dashboard','Overview']",
  "['inflation','Inflation']",
  "['labour','Labour']",
  "['growth','Growth & PMI']",
  "['rates','Rates & Yields']",
  "['fx','FX & Positioning']",
  "['calendar','Economic Calendar']",
  "['news','News']",
  "['quality','Data Quality']"
].forEach(tab => assert.ok(app.includes(tab), 'missing expected dashboard workspace ' + tab));

console.log('UI syntax and nine-workspace smoke checks passed.');
