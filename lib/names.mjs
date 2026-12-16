// Human names for URLs and searches. Pure: strings in, strings out.

/** Language codes we name in full when they lead a path (/es/..., /pt-br/...). */
export const LANGUAGES = {
  ar: 'Arabic', bg: 'Bulgarian', ca: 'Catalan', cs: 'Czech', da: 'Danish', de: 'German', el: 'Greek', en: 'English',
  es: 'Spanish', et: 'Estonian', fi: 'Finnish', fr: 'French', he: 'Hebrew', hi: 'Hindi', hr: 'Croatian', hu: 'Hungarian',
  id: 'Indonesian', it: 'Italian', ja: 'Japanese', ko: 'Korean', lt: 'Lithuanian', lv: 'Latvian', ms: 'Malay', nb: 'Norwegian',
  nl: 'Dutch', no: 'Norwegian', pl: 'Polish', pt: 'Portuguese', ro: 'Romanian', sk: 'Slovak', sl: 'Slovenian',
  sr: 'Serbian', sv: 'Swedish', th: 'Thai', tr: 'Turkish', uk: 'Ukrainian', vi: 'Vietnamese', zh: 'Chinese',
};

/** Words that read better in capitals on a card. */
const ACRONYMS = new Set(['ai', 'api', 'cli', 'csv', 'css', 'epub', 'faq', 'gpt', 'html', 'ios', 'json', 'mcp', 'pdf', 'php',
  'saas', 'sdk', 'seo', 'srt', 'svg', 'tsv', 'ui', 'url', 'ux', 'vtt', 'xml', 'yaml', 'xlsx', 'docx', 'pptx', 'idml', 'crm', 'b2b', 'diy', 'usa', 'uk', 'eu', 'llm', 'rag', 'gsc', 'qr', 'nft']);

/** The path of a URL, with hosts merged: https://www.x.com/a and https://x.com/a are the same page. */
export function pathOf(url) {
  try {
    const u = new URL(url);
    return decodeURIComponent(u.pathname) || '/';
  } catch {
    return String(url).startsWith('/') ? url : `/${url}`;
  }
}

/**
 * Codes that are also common country folders: /ca/ is a Canadian store far more often than Catalan, /uk/ a British
 * one more often than Ukrainian. Alone they are folders; with a region (/ca-es/, /uk-ua/) they are languages.
 */
export const COUNTRY_LIKE = new Set(['ca', 'uk']);

/** The language a path starts with (/es/..., /pt-br/...), or null. */
export function langOf(path) {
  const seg = path.split('/').filter(Boolean)[0] || '';
  const m = /^([a-z]{2})([-_][a-z]{2,4})?$/i.exec(seg);
  if (!m) return null;
  const code = m[1].toLowerCase();
  if (!LANGUAGES[code] || (!m[2] && COUNTRY_LIKE.has(code))) return null;
  return code;
}

/** Path segments without the language prefix. */
export function segmentsOf(path) {
  const segs = path.split('/').filter(Boolean);
  return langOf(path) ? segs.slice(1) : segs;
}

/** The section a page belongs to: its first folder (/blog/x -> "blog"), or "" for a page at the root. */
export function sectionOf(path) {
  const segs = segmentsOf(path);
  return segs.length > 1 ? segs[0] : '';
}

// An id, a hash or a one or two letter folder (/r/, /p/) says nothing about the page.
/**
 * Mixed-case tokens such as "recFuRMoWVJvYxCVE" (an Airtable record) or "dQw4w9WgXcQ": cut at case changes, the pieces
 * are short. CamelCase words ("HowToMakeBread": How, To, Make, Bread) have longer pieces and stay names.
 */
const mixedCaseId = (s) => {
  if (s.length < 10 || !/^[a-z0-9]+$/i.test(s) || !/[a-z]/.test(s) || !/[A-Z]/.test(s.slice(1))) return false;
  const pieces = s.match(/[A-Z]?[a-z]+|[A-Z]+(?![a-z])|\d+/g) || [];
  return pieces.length >= 4 && s.length / pieces.length < 3;
};
const looksLikeId = (s) => s.length <= 2 || /^[0-9a-f-]{8,}$/i.test(s) || /^\d+$/.test(s) || (/^[a-z0-9]{12,}$/i.test(s) && /\d/.test(s) && /[a-z]/i.test(s)) || mixedCaseId(s);

/** Longest name a card holds before it is cut at a word, with an ellipsis. */
export const MAX_NAME = 26;

/** "epub-translation" -> "EPUB translation". Trailing ids ("...-officer-qx87") go; a long slug is cut at a word. */
export function humanize(slug, max = MAX_NAME) {
  const words = slug.replace(/\.(html?|php|aspx?)$/i, '').split(/[-_+\s]+/).filter(Boolean);
  while (words.length > 1 && /\d/.test(words[words.length - 1]) && words[words.length - 1].length <= 8) words.pop();
  if (!words.length) return '';
  let out = '';
  for (const w of words) {
    const next = out ? `${out} ${w}` : w;
    if (out && next.length > max) { out += '…'; break; }
    out = next;
  }
  return cap(out);
}

function cap(s) {
  const words = s.split(' ');
  return words.map((w, i) => {
    const lw = w.toLowerCase(), bare = lw.replace(/…$/, '');
    if (ACRONYMS.has(bare)) return bare.toUpperCase() + (lw.endsWith('…') ? '…' : '');
    // a word with capitals inside (iPhone, JavaScript) is written as the site wrote it
    if (/[a-z][A-Z]/.test(w)) return w;
    return i === 0 ? lw.charAt(0).toUpperCase() + lw.slice(1) : lw;
  }).join(' ');
}

/**
 * A name for a page, for a card: "Your homepage", "EPUB translation", "EPUB translation, in Spanish".
 * The last folder that is not an id, made readable. Returns { name, lang }.
 */
export function pageName(path) {
  const lang = langOf(path);
  const all = segmentsOf(path), segs = all.filter((s) => !looksLikeId(s));
  // Only ids in the path (/p/123): the path itself is the most honest name.
  const home = !all.length;
  const base = segs.length ? humanize(segs[segs.length - 1]) : home ? 'Your homepage' : `/${all.join('/')}`.slice(0, MAX_NAME);
  const name = lang && lang !== 'en' ? `${home ? 'Homepage' : base},\nin ${LANGUAGES[lang]}` : base;
  return { name, lang };
}

/** Words of a domain or a search, lower case, no accents. */
const words = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(/[^a-z0-9]+/).filter(Boolean);

/**
 * Is this search the site's own name? "lane paper" and "paper lane" are both paper-lane.com: every word of the search is a
 * word of the domain, or the search squeezed is the domain squeezed.
 */
export function isBrandQuery(query, site) {
  const hostParts = site.replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0].split('.');
  const tld = new Set(['www', hostParts[hostParts.length - 1]]);
  const dw = words(hostParts.slice(0, -1).join(' '));
  // "blue fox.com" is the name too: the extension and www are not words of a search.
  const qw = words(query).filter((w) => !tld.has(w));
  if (!qw.length || !dw.length) return false;
  if (qw.join('') === dw.join('')) return true;
  // distinct words: "paper paper" is not paper-lane.com
  const uq = new Set(qw);
  return [...uq].every((w) => dw.includes(w)) && uq.size >= Math.min(2, dw.length);
}
