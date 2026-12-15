// Conservative Brazilian regional news selection. Headlines are coverage, not incident verification.
export const BRAZIL_STATES = Object.freeze({
  AC:'Acre', AL:'Alagoas', AP:'Amapá', AM:'Amazonas', BA:'Bahia', CE:'Ceará',
  DF:'Distrito Federal', ES:'Espírito Santo', GO:'Goiás', MA:'Maranhão', MT:'Mato Grosso',
  MS:'Mato Grosso do Sul', MG:'Minas Gerais', PA:'Pará', PB:'Paraíba', PR:'Paraná',
  PE:'Pernambuco', PI:'Piauí', RJ:'Rio de Janeiro', RN:'Rio Grande do Norte',
  RS:'Rio Grande do Sul', RO:'Rondônia', RR:'Roraima', SC:'Santa Catarina',
  SP:'São Paulo', SE:'Sergipe', TO:'Tocantins'
});
const norm = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const phrase = (text, word) => (' ' + text + ' ').includes(' ' + word + ' ');
const orderedStates = Object.entries(BRAZIL_STATES).sort((a,b) => b[1].length - a[1].length);
const impact = /\b(?:emergencia|evacuacao|evacuados|desabrigados|desalojados|desaparecid[oa]s?|mort[oa]s?|mortes?|fatal|vitimas|colapso|calamidade|grande porte|grandes proporcoes|estado de alerta|alerta vermelho|interdicao total|milhares|surto|epidemia|trag[ée]dia)\b/;
const categories = [
  ['hazmat', /\b(?:vazamento (?:quimico|toxico|radioativo)|contaminacao (?:quimica|radioativa)|acidente radiologico)\b/],
  ['health', /\b(?:surto|epidemia|emergencia sanitaria)\b/],
  ['natural', /\b(?:enchentes?|inundac(?:ao|oes)|alagamentos?|deslizamentos?|rompimento de barragem|ciclone|vendaval|tornado|tempestade|terremoto|seca extrema|incendio florestal|queimadas)\b/],
  ['fire', /\b(?:incendios?|explos(?:ao|oes))\b/],
  ['accident', /\b(?:acidentes?|colisao|desabamento|queda de aviao|naufragio)\b/],
  ['security', /\b(?:ataque|atentado|chacina|operacao de resgate|emergencia de seguranca)\b/]
];
const searchTerms = 'enchente OR inundação OR deslizamento OR barragem OR ciclone OR tempestade OR incêndio OR acidente OR desabamento OR explosão OR emergência OR surto OR calamidade OR ataque';
export function brazilFeedUrl(code) {
  if (!BRAZIL_STATES[code]) throw new Error('UF inválida');
  const url = new URL('https://news.google.com/rss/search');
  url.searchParams.set('q', '"' + BRAZIL_STATES[code] + '" (' + searchTerms + ') when:1d');
  url.searchParams.set('hl','pt-BR'); url.searchParams.set('gl','BR'); url.searchParams.set('ceid','BR:pt-419');
  return url.href;
}
function cleanHeadline(article) {
  const title = String(article.title || '').trim(), source = String(article.domain || '').trim();
  const suffix = ' - ' + source;
  return source && title.toLowerCase().endsWith(suffix.toLowerCase()) ? title.slice(0, -suffix.length).trim() : title;
}
export function brazilStateForTitle(title) {
  let text = norm(title);
  const found = [];
  for (const [code,name] of orderedStates) {
    const key = norm(name);
    // "para" is a common Portuguese preposition; require the accented proper name.
    if (code === 'PA' && !/(?:^|[^\p{L}])Pará(?:$|[^\p{L}])/u.test(title)) continue;
    // "acre" is also a measurement in English; regional feeds are Portuguese.
    if (code === 'AC' && !/(?:^|[^\p{L}])Acre(?:$|[^\p{L}])/u.test(title)) continue;
    if (!phrase(text,key)) continue;
    found.push(code);
    text = (' ' + text + ' ').replaceAll(' ' + key + ' ', ' ').trim();
  }
  return found.length === 1 ? found[0] : null;
}
export function classifyBrazilHeadline(title) {
  const text = norm(title);
  const category = categories.find(([,pattern]) => pattern.test(text))?.[0];
  if (!category) return null;
  const significant = impact.test(text);
  if (['fire','accident','security'].includes(category) && !significant) return null;
  return { category, significant };
}
export function selectBrazilNews(code, articles, now = Date.now()) {
  if (!BRAZIL_STATES[code]) return [];
  const seen = new Set();
  return (articles || []).flatMap(article => {
    const title = cleanHeadline(article), time = Date.parse(article.seendate);
    if (!title || !article.domain || article.domain === 'Google News' || article.language !== 'pt-BR' ||
        !/^https:\/\//i.test(article.url || '') || !Number.isFinite(time) || time > now + 15*60000 || now - time > 86400000 ||
        brazilStateForTitle(title) !== code) return [];
    const relevance = classifyBrazilHeadline(title);
    if (!relevance) return [];
    return [{...article,title,brState:code,brCategory:relevance.category,brSignificant:relevance.significant}];
  }).sort((a,b) => Number(b.brSignificant)-Number(a.brSignificant) || Date.parse(b.seendate)-Date.parse(a.seendate))
    .filter(article => { const key = norm(article.title); if (seen.has(key) || seen.has(article.url)) return false; seen.add(key); seen.add(article.url); return true; })
    .slice(0,5);
}
export async function loadBrazilNews(fetchArticles, now = Date.now()) {
  const codes = Object.keys(BRAZIL_STATES), rows = [], status = {};
  let cursor = 0;
  await Promise.all(Array.from({length:4}, async () => {
    while(cursor < codes.length) {
      const code = codes[cursor++];
      try {
        rows.push(...selectBrazilNews(code, await fetchArticles(brazilFeedUrl(code)), now));
        status[code] = 'fulfilled';
      } catch { status[code] = 'rejected'; }
    }
  }));
  return { articles: rows.sort((a,b)=>a.brState.localeCompare(b.brState) || Number(b.brSignificant)-Number(a.brSignificant) || Date.parse(b.seendate)-Date.parse(a.seendate)), status };
}
