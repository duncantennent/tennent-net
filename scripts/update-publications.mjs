// Updates the "Latest publications" list on publications/index.html from Duncan Tennent's ORCID record.
//
// Run with:  node scripts/update-publications.mjs
// Needs Node 18 or newer and nothing else. Run weekly by .github/workflows/update-publications.yml.
//
// What it does
//  1. Reads every work on the ORCID record (public API, no key needed).
//  2. Finds the authors for each one, from ORCID or, if ORCID has none, from Crossref by DOI.
//  3. Leaves out anything already in the hand-kept list further down the page, so nothing appears twice.
//  4. Writes the rest, newest first, between the ORCID:START and ORCID:END markers.
// If ORCID or the network fails, the page is left exactly as it was.

import { readFile, writeFile } from 'node:fs/promises';

const ORCID_ID = '0000-0001-5994-2279';
const API = process.env.ORCID_API || 'https://pub.orcid.org/v3.0';
const CROSSREF = process.env.CROSSREF_API || 'https://api.crossref.org';
const PAGE = new URL('../publications/index.html', import.meta.url);
const CONTACT = 'medicolegal@tennent.net'; // Crossref asks callers to give an address
const START = '<!-- ORCID:START -->', END = '<!-- ORCID:END -->';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const words = s => String(s).toLowerCase().replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/g, ' ').normalize('NFKD').replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(w => w.length > 2);

async function getJSON(url, headers = {}) {
  const res = await fetch(url, { headers: { Accept: 'application/json', 'User-Agent': `tennent.net publications (mailto:${CONTACT})`, ...headers } });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url}`);
  return res.json();
}

// Authors as "Surname, I." from ORCID contributors, or from Crossref
function orcidAuthors(work) {
  const list = work?.contributors?.contributor ?? [];
  return list.map(c => c?.['credit-name']?.value).filter(Boolean);
}
async function crossrefAuthors(doi) {
  try {
    const data = await getJSON(`${CROSSREF}/works/${encodeURIComponent(doi)}`);
    return (data?.message?.author ?? []).map(a => a.family ? `${a.family}${a.given ? ', ' + a.given.split(/[\s.-]+/).filter(Boolean).map(n => n[0] + '.').join('') : ''}` : a.name).filter(Boolean);
  } catch { return []; }
}

async function main() {
  const html = await readFile(PAGE, 'utf8');
  if (!html.includes(START) || !html.includes(END)) throw new Error('markers not found in publications page');

  // 1. Summaries of every work, one per group (ORCID groups duplicates of the same paper)
  const summary = await getJSON(`${API}/${ORCID_ID}/works`);
  const works = (summary.group ?? []).map(g => {
    const w = g['work-summary']?.[0] ?? {};
    const ids = w['external-ids']?.['external-id'] ?? [];
    const doi = ids.find(i => i['external-id-type'] === 'doi')?.['external-id-value'];
    return {
      code: w['put-code'],
      title: w.title?.title?.value ?? '',
      journal: w['journal-title']?.value ?? '',
      year: Number(w['publication-date']?.year?.value) || 0,
      month: Number(w['publication-date']?.month?.value) || 0,
      type: w.type ?? '',
      doi: doi ? doi.replace(/^https?:\/\/(dx\.)?doi\.org\//i, '') : '',
    };
  }).filter(w => w.title);

  // 2. Full records in batches of 100, for author lists
  const authors = new Map();
  for (let i = 0; i < works.length; i += 100) {
    const codes = works.slice(i, i + 100).map(w => w.code).join(',');
    try {
      const bulk = await getJSON(`${API}/${ORCID_ID}/works/${codes}`);
      for (const b of bulk.bulk ?? []) if (b.work) authors.set(b.work['put-code'], orcidAuthors(b.work));
    } catch (e) { console.warn('Could not read full records:', e.message); }
  }
  for (const w of works) {
    w.authors = authors.get(w.code) ?? [];
    if (!w.authors.length && w.doi) w.authors = await crossrefAuthors(w.doi);
  }

  // 3. Skip papers already in the hand-kept list (compared by the words of the title)
  const manual = html.split(END)[1];
  const manualParas = [...manual.matchAll(/<p>([\s\S]*?)<\/p>/g)].map(m => new Set(words(m[1])));
  const alreadyListed = w => {
    const t = words(w.title);
    if (t.length < 3) return false;
    return manualParas.some(p => t.filter(x => p.has(x)).length / t.length >= 0.85);
  };
  const fresh = works.filter(w => !alreadyListed(w)).sort((a, b) => b.year - a.year || b.month - a.month);

  // 4. Write them out
  const items = fresh.map(w => {
    const who = w.authors.length ? esc(w.authors.length > 8 ? w.authors.slice(0, 8).join(', ') + ' et al.' : w.authors.join(', ')) + ', ' : '';
    const link = w.doi ? ` <a href="https://doi.org/${esc(w.doi)}">doi:${esc(w.doi)}</a>` : '';
    return `<p>${who}${w.year || ''}. ${esc(w.title.replace(/\.$/, ''))}.${w.journal ? ` <i>${esc(w.journal)}</i>.` : ''}${link}</p>`;
  });
  const today = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/London' });
  const block = `${START}\n<section id="latest"${items.length ? '' : ' hidden'}>\n<h2>Latest publications</h2>\n<p class="note">Updated automatically from my ORCID record, last checked ${today}.</p>\n${items.join('\n')}\n</section>\n${END}`;
  const next = html.replace(new RegExp(`${START}[\\s\\S]*?${END}`), block);
  if (next !== html) await writeFile(PAGE, next);
  console.log(`ORCID: ${works.length} works, ${fresh.length} not already listed; page ${next !== html ? 'updated' : 'unchanged'}.`);
}

main().catch(e => { console.warn('Publications not updated, page left as it was:', e.message); process.exitCode = 0; });
