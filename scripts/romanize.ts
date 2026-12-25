import { pinyin } from 'pinyin-pro';

/**
 * Pinyin for the names nobody has translated, mostly metro stations.
 *
 * Plain transliteration ran a whole name together — 珠江新城 came out as
 * "Zhujiangxincheng", 体育西路 as "Tiyuxilu" — which nobody can read or match to a sign.
 * This follows the rule Chinese place-name romanization uses: the proper name is one
 * word, the generic term after it (路, 公园, 中心, 新城 …) is written apart:
 * "Zhujiang Xincheng", "Tiyu Xilu", "Renmin Lu".
 *
 * Only known generic endings are split off (street endings 路, 街 and multi-character
 * ones), and only when at least two characters of proper name remain (客村 stays
 * "Kecun"). A dictionary segmenter was tried first and guessed wrong boundaries
 * ("Pu Dianlu" for 浦电路), which reads worse than no space.
 *
 * Two endings are translated rather than spelled, because a foreign visitor navigates
 * by them: a final compass character (车陂南 → "Chebei South") and a railway station
 * the metro stop is named after (广州东站 → "Guangzhou East Railway Station").
 */
const COMPASS: Record<string, string> = { 东: 'East', 西: 'West', 南: 'South', 北: 'North' };

/** Generic endings, longest first, with their spelling. */
const TAILS: [string, string][] = [
  ['大会展中心', 'Da Huizhan Zhongxin'],
  ['会展中心', 'Huizhan Zhongxin'],
  ['体育中心', 'Tiyu Zhongxin'],
  ['商贸城', 'Shangmaocheng'],
  ['国际机场', 'International Airport'],
  ['机场', 'Airport'],
  // Translated: a visitor needs to know these are a coach terminal and a border crossing.
  ['客运站', 'Coach Station'],
  ['口岸', 'Port'],
  ['体育馆', 'Tiyuguan'],
  ['体育场', 'Tiyuchang'],
  ['中心', 'Zhongxin'],
  ['新城', 'Xincheng'],
  ['公园', 'Gongyuan'],
  ['广场', 'Guangchang'],
  ['大道', 'Dadao'],
  ['大街', 'Dajie'],
  ['大桥', 'Daqiao'],
  ['东路', 'Donglu'],
  ['西路', 'Xilu'],
  ['南路', 'Nanlu'],
  ['北路', 'Beilu'],
  ['中路', 'Zhonglu'],
  ['码头', 'Matou'],
  // Of the one-character endings only the street ones are split: 园, 村, 门, 山 … end
  // too many names that are one word (烈士陵园 "Lieshilingyuan", 中关村 "Zhongguancun").
  ['路', 'Lu'],
  ['街', 'Jie'],
];

const title = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
/** Syllables run together, with the apostrophe pinyin needs before a/o/e: 祁安 → "qi'an". */
const spell = (cn: string) =>
  (pinyin(cn, { toneType: 'none', type: 'array' }) as string[])
    .map((s, i) => (i && /^[aoe]/.test(s) ? `'${s}` : s))
    .join('')
    .replace(/\s+/g, '');
const stripQualifiers = (cn: string) => cn.replace(/[（(][^）)]*[）)]/g, '').trim();

/** "Zhujiang Xincheng": the proper name, then each generic ending as its own word. */
export function romanize(cn: string, inner = false): string {
  // Parenthetical qualifiers are always noise once transliterated — 西岭雪山（滑雪场景区）
  // would become "Xilingxueshan（huaxuechangjingqu）", brackets and all.
  cn = stripQualifiers(cn);
  // 客运站 and 汽车站 are bus stations, not railway ones.
  const rail = /(客运|汽车|公交)站$/.test(cn) ? null : cn.match(/^(.{2,}?)(?:高铁|火车)?([东西南北])?站$/);
  if (rail) return `${romanize(rail[1])}${rail[2] ? ` ${COMPASS[rail[2]]}` : ''} Railway Station`;
  if (cn === '机场') return 'Airport'; // 机场北 is "Airport North"
  const last = cn.slice(-1);
  if (cn.length >= 3 && COMPASS[last] && !COMPASS[cn.slice(-2, -1)]) {
    return `${romanize(cn.slice(0, -1))} ${COMPASS[last]}`;
  }
  for (const [tail, spelt] of TAILS) {
    // One-character endings split once: 稻香湖路 is "Daoxianghu Lu", not "Daoxiang Hu Lu".
    if (inner && tail.length === 1) continue;
    if (cn.endsWith(tail) && cn.length - tail.length >= 2) return `${romanize(cn.slice(0, -tail.length), true)} ${spelt}`;
  }
  const out = spell(cn);
  return out ? title(out) : cn;
}

/** Romanize a place name, translating the common structural suffixes. */
export function romanizePlace(cn: string): string {
  // Drop parenthetical qualifiers — 机场北(2号航站楼) romanizes to an unreadable blob.
  cn = stripQualifiers(cn);
  const suffixes: [RegExp, string][] = [
    [/地铁站$/, ' Station'],
    [/火车站$/, ' Railway Station'],
    [/汽车客运站$/, ' Bus Station'],
    [/汽车站$/, ' Bus Station'],
    [/机场$/, ' Airport'],
    [/大学$/, ' University'],
    [/学院$/, ' College'],
    [/医院$/, ' Hospital'],
    [/公园$/, ' Park'],
    [/广场$/, ' Plaza'],
    [/口岸$/, ' Port'],
    [/区$/, ' District'],
  ];
  for (const [re, en] of suffixes) {
    if (!re.test(cn)) continue;
    const name = romanize(cn.replace(re, ''));
    // A stop named after a railway station is already "… Railway Station".
    return / Station$/.test(name) ? name : name + en;
  }
  return romanize(cn);
}
