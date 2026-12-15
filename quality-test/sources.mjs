// Finds sources for one lesson: plan the searches, run them, then filter the results in code.
import { askGemini, searchWeb } from './api.mjs';

const RECENT_YEARS = 3;
const ENOUGH_RESULTS = 3;
// Shops, course sellers, AI encyclopedias and sites that hide content behind a login.
const BLOCKED = ['grokipedia.com', 'amazon.com', 'udemy.com', 'coursera.org', 'slideshare.net', 'scribd.com', 'pinterest.com', 'facebook.com', 'instagram.com', 'tiktok.com', 'quora.com', 'fiveable.me', 'coursehero.com'];

const planSchema = {
  type: 'object',
  properties: {
    searches: {
      type: 'array',
      description: 'One or two searches. The first is always in English.',
      items: {
        type: 'object',
        properties: {
          language: { type: 'string', description: 'Language name in English, such as English or Hebrew' },
          query: { type: 'string', description: 'Short, specific web search query, written in that language' },
          sites: { type: 'array', items: { type: 'string' }, description: '4 to 8 real, authoritative websites in that language. Domain only, such as example.org' },
        },
        required: ['language', 'query', 'sites'],
      },
    },
    timely: { type: 'boolean', description: 'True only if the facts in this lesson change from year to year, such as tax rates, fees, laws or medical guidelines. False for stable ideas, including programming basics and investing principles' },
  },
  required: ['searches', 'timely'],
};

const planPrompt = (course, lesson) => `Plan web searches that find the most reliable sources for one lesson.

Course subject: ${course.subject}
${course.country ? `Learner's country: ${course.country}\n` : ''}Lesson: ${lesson.title}
What it teaches: ${lesson.description}

Rules:
- The first search is in English, whatever language the lesson is written in.
- Add a second search in another language only if the best sources for this subject are likely to be in that language. Examples: local tax rules, a local stock exchange, the grammar of a language, a national cuisine. Otherwise use only one search.
- The second language depends on the subject and country, never on the language the lesson is written in.
- Search for what this lesson teaches, not for the course subject in general.
- sites: official documentation, universities, museums, public institutions, regulators and respected publications. No content farms, shops or course sellers.`;

function rejectReason({ url, content }, timely) {
  const { hostname, pathname } = new URL(url);
  if (BLOCKED.some((d) => hostname === d || hostname.endsWith(`.${d}`))) return 'blocked site';
  if (/\/(v|version\/|release-)?\d+\.\d+(\.\d+)*\//i.test(pathname)) return 'page for one specific software version';
  if (/download/i.test(pathname) || /\.(txt|rst|docx?|xlsx?|pptx?|zip|csv)$/i.test(pathname)) return 'file download';
  if (/למנויים בלבד|subscribers only/i.test(content)) return 'subscribers only';
  const year = Number(pathname.match(/\/((?:19|20)\d\d)(?=[/-]|\d{4})/)?.[1]);
  if (timely && year && year < new Date().getFullYear() - RECENT_YEARS) return `from ${year}`;
  return null;
}

const pageKey = (url) => { const { hostname, pathname } = new URL(url); return hostname.replace(/^www\./, '') + pathname.replace(/\/$/, '').toLowerCase(); };

export async function findSources(course, lesson) {
  const plan = await askGemini(planPrompt(course, lesson), planSchema);
  plan.searches = plan.searches.slice(0, 2);
  const since = plan.timely ? `${new Date().getFullYear() - RECENT_YEARS}-01-01` : undefined;
  const kept = new Map();
  const rejected = [];

  for (const { language, query, sites } of plan.searches) {
    const collect = async (onlySites) => {
      let count = 0;
      for (const page of await searchWeb(query, { sites: onlySites, since })) {
        const reason = rejectReason(page, plan.timely);
        if (reason) rejected.push({ url: page.url, reason });
        else if (!kept.has(pageKey(page.url))) {
          kept.set(pageKey(page.url), { ...page, searchLanguage: language, trusted: onlySites.length > 0 });
          count += 1;
        }
      }
      return count;
    };
    // Trusted sites first. If they have too little, search the whole web too.
    if ((await collect(sites)) < ENOUGH_RESULTS) await collect([]);
  }
  return { plan, rejected, results: [...kept.values()].map((page, id) => ({ id, ...page })) };
}

// Keeps only sources whose quote really appears in the search result.
const normalize = (text) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export function verifySources(sources, results) {
  const valid = [];
  const dropped = [];
  for (const source of sources) {
    const quote = normalize(source.evidence);
    const page = results[source.id];
    if (page && quote.split(' ').length >= 5 && normalize(page.content).includes(quote)) valid.push(source);
    else dropped.push({ ...source, url: page?.url });
  }
  return { valid, dropped };
}
