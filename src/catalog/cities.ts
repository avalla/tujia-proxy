/**
 * The cities this proxy supports, hand-maintained.
 *
 * Everything here is small, stable, and not derivable from the taxonomy dump, so it
 * is written by hand rather than generated:
 *
 *  - `id` is Tujia's cityId. It is NOT guessable — the ids in the original code were
 *    wrong (30 is Weihai, not Shenzhen). Each one below was verified by searching it
 *    and reading `cityName` back off a result. Verify a new one the same way before
 *    adding it, then run `bun run catalog -- --city <id>`.
 *  - `lng`/`lat` fill the type-1 city condition. Tujia keys the search off `value`
 *    (cityId) — a search for city 49 with Guangzhou's coordinates still returns
 *    Shenzhen — so these are context, not a filter. Each is still a real bd09 point
 *    lifted from that city's own taxonomy (the source entry is named in a comment),
 *    rather than a WGS84 city centre converted by hand.
 *  - `landmarks` are the "how far is it from X" anchors the UI offers. Coordinates
 *    come from Tujia's own taxonomy (`value` names the entry), so they are bd09 by
 *    construction and measuring them against unit coordinates needs no conversion.
 */

import type { Catalog } from './types';

export interface Landmark {
  /** Stable key used on the wire (`landmarkKey` on a search request). */
  key: string;
  name: string;
  nameCn: string;
  /** The taxonomy entry these coordinates were lifted from. */
  value: string;
  lng: number;
  lat: number;
}

/**
 * A station that exists but that Tujia's taxonomy leaves out, so no generator run can
 * produce it. It has no Tujia filter id and so cannot be searched on; it exists for
 * geometry only — nearest-station on cards and the line advice in the UI.
 */
export interface ExtraStation {
  /** The line's Chinese name exactly as the catalog has it (`MetroLine.cn`). */
  line: string;
  cn: string;
  en: string;
  lng: number;
  lat: number;
  /** Where the coordinates come from, since they cannot come from a station entry. */
  source: string;
}

/**
 * A neighbourhood worth staying in, with the reason. Listed under "Where to stay" in the
 * Best location menu; picking it searches around `station` and shows `why`.
 */
export interface Area {
  name: string;
  nameCn: string;
  /** Why it is recommended, in a few words, beside the name in the menu. */
  tagline: string;
  /**
   * The station to search around, as the catalog spells it minus the 地铁站 suffix.
   * `/api/v1/filters` resolves it against the generated catalog and drops a tip whose
   * station no longer exists, so a regeneration cannot leave a dead button behind.
   * Exactly one of `station` and `place` is set.
   */
  station?: string;
  /**
   * For a city with no metro: a taxonomy place (a 商圈 `8_*` or scenic spot `5_*`) to
   * search around instead. Tujia takes it as the same type-5 anchor as a station
   * (verified on Sanya's 大东海 `8_61887`: median distance 0.35 km against 10.8 km
   * unanchored), so it only needs its value and the coordinates the taxonomy gives.
   */
  place?: { value: string; lng: number; lat: number };
  /** One or two sentences: what the area is like and who it suits. */
  why: string;
}

/** What a trip is for, in the city chooser's first question. */
export type TripTag = 'fairs' | 'sourcing' | 'history' | 'nature' | 'beach' | 'food';

export interface City {
  /** Tujia cityId. */
  id: string;
  slug: string;
  name: string;
  nameCn: string;
  /** Goes into the type-1 condition as both `pingYin` and `pinYin`. */
  pinyin: string;
  /** Two sentences for the page before a search: what the city is, where its fairs are, where people stay. */
  summary: string;
  /** A few words for the city chooser, why someone goes there. */
  tagline: string;
  /** What the city is good for, so the chooser can narrow the list. Work and leisure alike. */
  tags: TripTag[];
  lng: number;
  lat: number;
  /** First entry is the default anchor for distance filtering. Never empty. */
  landmarks: Landmark[];
  /** Where to stay, best all-round pick first. */
  areas: Area[];
  extraStations?: ExtraStation[];
  /**
   * Announced fair dates, offered as optional date shortcuts in the guide (never as the
   * default: most visitors are not going to a fair). Past ones drop out on their own.
   * Add a session only once its dates are published.
   */
  fairDates?: FairDates[];
}

export interface FairDates {
  /** Short and English: "Canton Fair · Phase 2". */
  name: string;
  /** What is on, a few words. */
  hint: string;
  /** First and last day of the fair, YYYY-MM-DD. */
  start: string;
  end: string;
  /** The landmark it is held at, so the shortcut also measures distances from it. */
  landmark: string;
}

export const CITIES: City[] = [
  {
    id: '45',
    slug: 'guangzhou',
    name: 'Guangzhou',
    nameCn: '广州',
    pinyin: 'guangzhou',
    summary: 'Southern China\'s trading capital: Cantonese food, the Pearl River and the old Xiguan streets, plus the Canton Fair every spring and autumn at the Pazhou complex. Fair visitors stay in Pazhou or Kecun; Zhujiang New Town and Beijing Road suit sightseeing and longer stays.',
    tagline: 'Canton Fair, Cantonese food',
    tags: ['fairs', 'sourcing', 'food'],
    // Sniffed from m.tujia.com's own type-1 condition for Guangzhou.
    lng: 113.27100372314453,
    lat: 23.135400772094727,
    landmarks: [
      {
        key: 'canton-fair',
        name: 'Canton Fair complex',
        nameCn: '中国进出口商品交易会展馆',
        value: '5_23158498',
        lng: 113.36747,
        lat: 23.106647,
      },
    ],
    // 141st session, spring 2027, as published in November 2026. The autumn 2027 dates
    // are not out yet.
    fairDates: [
      { name: 'Canton Fair · Phase 1', hint: 'electronics, machinery, vehicles', start: '2027-04-15', end: '2027-04-19', landmark: 'canton-fair' },
      { name: 'Canton Fair · Phase 2', hint: 'home goods, gifts, building materials', start: '2027-04-23', end: '2027-04-27', landmark: 'canton-fair' },
      { name: 'Canton Fair · Phase 3', hint: 'textiles, fashion, toys, food', start: '2027-05-01', end: '2027-05-05', landmark: 'canton-fair' },
    ],
    areas: [
      {
        name: 'Kecun',
        nameCn: '客村',
        tagline: 'near the fair, better value',
        station: '客村',
        why: 'Two stops from the fair on Line 8, with Line 3 into Tianhe. A lived-in Haizhu neighbourhood with local food, usually better value than Pazhou during fair weeks.',
      },
      {
        name: 'Pazhou',
        nameCn: '琶洲',
        tagline: 'walk to the fair',
        station: '琶洲',
        why: 'On the fair\'s doorstep: walk to the halls. Mostly new towers with little street life, and the first area to fill up and get dear during the fair, so book early.',
      },
      {
        name: 'Zhujiang New Town',
        nameCn: '珠江新城',
        tagline: 'CBD, dining',
        station: '珠江新城',
        why: 'The Tianhe CBD: riverside towers facing Canton Tower, big malls and the widest choice of international restaurants. A change at Kecun to reach the fair.',
      },
      {
        name: 'Beijing Road',
        nameCn: '北京路',
        tagline: 'old town, sights',
        station: '公园前',
        why: 'Old Guangzhou: the Beijing Road pedestrian street, dim sum houses and temples, where Lines 1 and 2 cross. Best for sightseeing; the longest ride to the fair of the four.',
      },
    ],
  },
  {
    id: '49',
    slug: 'shenzhen',
    name: 'Shenzhen',
    nameCn: '深圳',
    pinyin: 'shenzhen',
    summary: 'China\'s tech and electronics hub across the border from Hong Kong, with the Huaqiangbei markets, OCT\'s parks and the Shekou waterfront. The big shows run at Shenzhen World in Bao\'an, about 30 km from Futian and Luohu, where most listings are.',
    tagline: 'Tech shows, electronics markets',
    tags: ['fairs', 'sourcing'],
    // Futian CBD, from the 商圈 entry 会展中心/CBD (8_87274) — Tujia's own bd09 point.
    lng: 114.06739,
    lat: 22.536385,
    landmarks: [
      {
        // The big Bao'an venue (Shenzhen World), where the large trade fairs run.
        key: 'shenzhen-world',
        name: 'Shenzhen World Convention Centre',
        nameCn: '深圳国际会展中心',
        value: '5_65761211',
        lng: 113.77086,
        lat: 22.705263,
      },
      {
        // The older Futian venue, still used for smaller shows.
        key: 'futian-cec',
        name: 'Futian Convention Centre',
        nameCn: '深圳会展中心',
        value: '8_87274',
        lng: 114.06739,
        lat: 22.536385,
      },
      {
        key: 'baoan-airport',
        name: "Bao'an International Airport",
        nameCn: '深圳宝安国际机场',
        value: '2_10051',
        lng: 113.81841,
        lat: 22.637526,
      },
    ],
    areas: [
      {
        name: 'Futian CBD',
        nameCn: '福田中心区',
        tagline: 'centre, Futian venue',
        station: '购物公园',
        why: 'Central Shenzhen: the Futian Convention Centre, Coco Park bars and malls, Lines 1 and 3. Pick it for a show in Futian or for city life; Shenzhen World is a long ride from here.',
      },
      {
        name: 'Shenzhen World',
        nameCn: '国际会展中心周边',
        tagline: 'walk to the expo',
        station: '国展',
        why: 'Walk to Shenzhen World, with Lines 12 and 20 at the door and the airport close. A new, quiet district: right for a fair week, far from the rest of the city.',
      },
      {
        name: 'Fuyong',
        nameCn: '福永',
        tagline: 'direct to the expo',
        station: '福永',
        why: 'Bao\'an\'s established town centre, direct to the expo on Line 12, with more shops and places to eat than the expo district itself.',
      },
      {
        name: 'Shekou',
        nameCn: '蛇口',
        tagline: 'expats, ferries to HK',
        station: '海上世界',
        why: 'The expat corner of Nanshan: waterfront, Western food, and ferries to Hong Kong airport and Macau from Shekou port.',
      },
      {
        name: 'Luohu',
        nameCn: '罗湖',
        tagline: 'HK border, cheaper',
        station: '罗湖',
        why: 'At the Lo Wu border crossing to Hong Kong, next to Dongmen shopping. Older, cheaper housing; handy for trips south.',
      },
    ],
  },
  {
    id: '23',
    slug: 'shanghai',
    name: 'Shanghai',
    nameCn: '上海',
    pinyin: 'shanghai',
    summary: 'China\'s largest city: the Bund, the plane-tree streets of the French Concession and Pudong\'s skyline. The NECC in Hongqiao hosts the biggest fairs, including the Import Expo, and SNIEC in Pudong most of the rest; Jing\'an and People\'s Square are a metro ride from both.',
    tagline: 'The big fairs, the Bund, the skyline',
    tags: ['fairs', 'history', 'food'],
    // 上海火车站 (4_76335)
    lng: 121.4617,
    lat: 31.25503,
    landmarks: [
      {
        key: 'necc',
        name: 'National Exhibition & Convention Centre',
        nameCn: '国家会展中心(上海)',
        value: '5_756379',
        lng: 121.30838,
        lat: 31.19586,
      },
      {
        key: 'sniec',
        name: 'Shanghai New International Expo Centre',
        nameCn: '上海新国际博览中心',
        value: '5_3818620',
        lng: 121.5745,
        lat: 31.216602,
      },
      {
        key: 'pudong-airport',
        name: 'Pudong International Airport',
        nameCn: '上海浦东国际机场',
        value: '2_76340',
        lng: 121.81509,
        lat: 31.157478,
      },
    ],
    areas: [
      {
        name: 'French Concession',
        nameCn: '衡山路–复兴路历史风貌区',
        tagline: 'leafy, cafés',
        station: '陕西南路',
        why: 'Plane-tree streets, cafés and old lane houses, with three lines at Shaanxi South Road. The most pleasant base for a first visit.',
      },
      {
        name: 'Jing\'an',
        nameCn: '静安',
        tagline: 'central, shopping',
        station: '静安寺',
        why: 'Central and polished: Jing\'an Temple and West Nanjing Road shopping, with Line 2 running straight to Hongqiao one way and Lujiazui the other.',
      },
      {
        name: 'People\'s Square',
        nameCn: '人民广场',
        tagline: 'near the Bund',
        station: '人民广场',
        why: 'The hub where Lines 1, 2 and 8 meet, a walk from the Bund. Busy and central rather than charming.',
      },
      {
        name: 'Lujiazui',
        nameCn: '陆家嘴',
        tagline: 'skyline, direct to SNIEC',
        station: '陆家嘴',
        why: 'The skyline side of the river, business towers and riverside walks, and Line 2 direct to SNIEC at Longyang Road.',
      },
      {
        name: 'Hongqiao',
        nameCn: '虹桥',
        tagline: 'for NECC, rail, flights',
        station: '虹桥火车站',
        why: 'For the National Exhibition and Convention Center (CIIE): the rail hub and Hongqiao airport next door. An office district, quiet at night.',
      },
      {
        name: 'Longyang Road',
        nameCn: '龙阳路',
        tagline: 'walk to SNIEC',
        station: '龙阳路',
        why: 'For SNIEC, a short walk away: five metro lines and the Maglev to Pudong airport meet here.',
      },
    ],
  },
  {
    id: '48',
    slug: 'beijing',
    name: 'Beijing',
    nameCn: '北京',
    pinyin: 'beijing',
    summary: 'The capital: the Forbidden City, the hutongs and the Great Wall an hour or two out. Trade shows run at the New China International Exhibition Centre in Shunyi, by the Capital airport and far from Wangfujing, Sanlitun and the hutongs where most visitors stay.',
    tagline: 'Forbidden City, Great Wall, trade shows',
    tags: ['fairs', 'history'],
    // 北京火车站 (4_86615)
    lng: 116.4338,
    lat: 39.90977,
    landmarks: [
      {
        key: 'beijing-station',
        name: 'Beijing Railway Station',
        nameCn: '北京火车站',
        value: '4_86615',
        lng: 116.4338,
        lat: 39.90977,
      },
      {
        // Tujia has no standalone entry for 新国展. This used to be the 商圈 covering
        // the airport and the venue together (8_81728, 116.59454, 40.08726), which sat
        // ~3 km east beside Terminal 2 and made the airport line look like the way to
        // the fair. Guozhan station (Line 15) is the venue's own stop, at its south
        // gate, so it is the closer bd09 point Tujia actually ships.
        key: 'ciec-shunyi',
        name: 'New China Intl Exhibition Centre (Shunyi)',
        nameCn: '新国展 (国展地铁站)',
        value: '1_271105',
        lng: 116.56172,
        lat: 40.075928,
      },
      {
        key: 'capital-airport',
        name: 'Capital International Airport',
        nameCn: '北京首都国际机场',
        value: '2_86614',
        lng: 116.609566,
        lat: 40.083813,
      },
      {
        key: 'daxing-airport',
        name: 'Daxing International Airport',
        nameCn: '北京大兴国际机场',
        value: '2_70179291',
        lng: 116.43569,
        lat: 39.5199,
      },
    ],
    areas: [
      {
        name: 'Wangfujing',
        nameCn: '王府井',
        tagline: 'by the Forbidden City',
        station: '王府井',
        why: 'Central: the Forbidden City and Tiananmen within walking distance, Line 1 along Chang\'an Avenue.',
      },
      {
        name: 'Nanluoguxiang',
        nameCn: '南锣鼓巷',
        tagline: 'courtyard lanes',
        station: '南锣鼓巷',
        why: 'Courtyard houses and lanes between the Drum Tower and the Houhai lakes. Atmospheric; expect small rooms and thin walls.',
      },
      {
        name: 'Sanlitun',
        nameCn: '三里屯',
        tagline: 'nightlife, expats',
        station: '工人体育场',
        why: 'Bars, restaurants and embassies, the most international part of town, on Lines 3 and 17.',
      },
      {
        name: 'Guomao CBD',
        nameCn: '国贸',
        tagline: 'business, modern',
        station: '国贸',
        why: 'Modern towers on Lines 1 and 10: easy for meetings and for the Line 10 loop, less character.',
      },
      {
        name: 'Shunyi',
        nameCn: '新国展',
        tagline: 'for CIEC, airport',
        station: '国展',
        why: 'For the China International Exhibition Center, with Line 15 at the door and Capital Airport nearby. Suburban, about 20 km from the centre.',
      },
    ],
    extraStations: [
      {
        // Tujia lists only Caoqiao and Daxingxincheng on 大兴机场线 (rechecked
        // 2026-10-20), dropping the terminus the line exists for. The station is
        // under the terminal, so the airport's own taxonomy point stands in for it.
        line: '大兴机场线',
        cn: '大兴机场地铁站',
        en: 'Daxing Airport Station',
        lng: 116.43569,
        lat: 39.5199,
        source: '2_70179291 (北京大兴国际机场)',
      },
    ],
  },
  {
    id: '22',
    slug: 'chongqing',
    name: 'Chongqing',
    nameCn: '重庆',
    pinyin: 'chongqing',
    summary: 'A steep river city where the Yangtze meets the Jialing: hotpot, night views, a monorail through a building, and the start of the Yangtze cruises. The International Expo Centre is at Yuelai in the north; Jiefangbei is the old centre.',
    tagline: 'Hotpot, river views, Yangtze cruises',
    tags: ['fairs', 'food', 'nature'],
    // 重庆火车站 (4_72207)
    lng: 106.5541,
    lat: 29.55601,
    landmarks: [
      {
        key: 'ciec',
        name: 'Chongqing International Expo Centre',
        nameCn: '重庆国际博览中心',
        value: '5_756298',
        lng: 106.54818,
        lat: 29.724983,
      },
      {
        key: 'jiangbei-airport',
        name: 'Jiangbei International Airport',
        nameCn: '重庆江北国际机场',
        value: '2_756289',
        lng: 106.66132,
        lat: 29.72422,
      },
      {
        key: 'chongqing-station',
        name: 'Chongqing Railway Station',
        nameCn: '重庆火车站',
        value: '4_72207',
        lng: 106.5541,
        lat: 29.55601,
      },
    ],
    areas: [
      {
        name: 'Jiefangbei',
        nameCn: '解放碑',
        tagline: 'downtown, river views',
        station: '小什字',
        why: 'Downtown on the Yuzhong peninsula: Hongyadong, hotpot streets and river views. Steep and dense, so check the floor and whether there is a lift.',
      },
      {
        name: 'Guanyinqiao',
        nameCn: '观音桥',
        tagline: 'malls, newer, flatter',
        station: '观音桥',
        why: 'Jiangbei\'s commercial heart across the river: big malls, newer buildings and flatter streets.',
      },
      {
        name: 'Yuelai',
        nameCn: '悦来',
        tagline: 'for the expo center',
        station: '国博中心',
        why: 'For the Chongqing International Expo Center, on Line 6. A quiet new district, closer to the airport than to downtown.',
      },
    ],
  },
  {
    id: '10',
    slug: 'chengdu',
    name: 'Chengdu',
    nameCn: '成都',
    pinyin: 'chengdu',
    summary: 'Sichuan\'s capital: pandas, teahouses and some of China\'s best food, and the way in to Leshan and Jiuzhaigou. Fairs run at Century City in the south and the Western China Expo City further out, both on Line 1; Chunxi Road and Kuanzhai Alley are the lively centre.',
    tagline: 'Pandas, Sichuan food, western fairs',
    tags: ['fairs', 'food', 'nature'],
    // 环球中心/世纪城新会展 (8_65359)
    lng: 104.07714,
    lat: 30.562103,
    landmarks: [
      {
        key: 'century-city',
        name: 'Century City Convention Centre',
        nameCn: '环球中心/世纪城新会展',
        value: '8_65359',
        lng: 104.07714,
        lat: 30.562103,
      },
      {
        key: 'western-expo',
        name: 'Western China International Expo City',
        nameCn: '中国西部国际博览城',
        value: '5_755320',
        lng: 104.08788,
        lat: 30.426514,
      },
      {
        key: 'shuangliu-airport',
        name: 'Shuangliu International Airport',
        nameCn: '成都双流国际机场',
        value: '2_755299',
        lng: 103.95817,
        lat: 30.565434,
      },
      {
        key: 'tianfu-airport',
        name: 'Tianfu International Airport',
        nameCn: '成都天府国际机场',
        value: '2_70179294',
        lng: 104.453,
        lat: 30.313843,
      },
    ],
    areas: [
      {
        name: 'Chunxi Road',
        nameCn: '春熙路',
        tagline: 'centre, nightlife',
        station: '春熙路',
        why: 'The centre: Taikoo Li, shopping and nightlife, where Lines 2 and 3 cross.',
      },
      {
        name: 'Kuanzhai Alley',
        nameCn: '宽窄巷子',
        tagline: 'old lanes',
        station: '宽窄巷子',
        why: 'Old-town lanes and the teahouses of People\'s Park: calmer evenings, close to the sights.',
      },
      {
        name: 'Century City',
        nameCn: '世纪城',
        tagline: 'for the expo',
        station: '世纪城',
        why: 'Beside the Century City expo centre in the high-tech zone: new towers, Line 1, and Line 18 express to Tianfu airport.',
      },
      {
        name: 'Western China Expo',
        nameCn: '西博城',
        tagline: 'for the expo',
        station: '西博城',
        why: 'For the Western China International Expo City, with Lines 1, 6 and 18 at the door. A new-build district far south of the centre.',
      },
    ],
  },
  {
    id: '7',
    slug: 'hangzhou',
    name: 'Hangzhou',
    nameCn: '杭州',
    pinyin: 'hangzhou',
    summary: 'West Lake, tea villages in the hills and Alibaba\'s home town. The International Expo Centre is across the Qiantang River in Xiaoshan; the lake shore and Wulin Square are the classic places to stay, Qianjiang New Town the business one.',
    tagline: 'West Lake, tea hills, Alibaba',
    tags: ['fairs', 'nature', 'history'],
    // 汽车北站/国际会展中心区域 (8_62476)
    lng: 120.11909,
    lat: 30.323261,
    landmarks: [
      {
        key: 'hiec',
        name: 'Hangzhou International Expo Centre',
        nameCn: '杭州国际博览中心',
        value: '5_62547',
        lng: 120.2452,
        lat: 30.23592,
      },
      {
        key: 'xiaoshan-airport',
        name: 'Xiaoshan International Airport',
        nameCn: '杭州萧山国际机场',
        value: '2_755155',
        lng: 120.44385,
        lat: 30.241833,
      },
    ],
    areas: [
      {
        name: 'West Lake east shore',
        nameCn: '湖滨',
        tagline: 'by West Lake',
        station: '龙翔桥',
        why: 'A short walk to West Lake and the Hubin shopping streets. The classic base; busiest at weekends.',
      },
      {
        name: 'Wulin Square',
        nameCn: '武林广场',
        tagline: 'central, good value',
        station: '武林广场',
        why: 'Central and practical on Lines 1 and 3, a little back from the lake and often better value.',
      },
      {
        name: 'Qianjiang New Town',
        nameCn: '钱江新城',
        tagline: 'modern CBD',
        station: '市民中心',
        why: 'The modern CBD on the Qiantang river, with its evening light shows, on Lines 4 and 7.',
      },
      {
        name: 'Expo Center',
        nameCn: '奥体博览城',
        tagline: 'for the expo',
        station: '博览中心',
        why: 'For the Hangzhou International Expo Center on the south bank, on Line 6.',
      },
    ],
  },
  {
    id: '17',
    slug: 'xian',
    name: "Xi'an",
    nameCn: '西安',
    pinyin: 'xian',
    summary: 'The ancient capital at the start of the Silk Road: city walls, the Muslim Quarter and the Terracotta Army an hour east. Stay inside the walls for the sights; Chanba, in the east, is the expo district.',
    tagline: 'City walls, Terracotta Army',
    tags: ['history', 'food'],
    // 西安国际会展中心 (5_831880)
    lng: 109.04766,
    lat: 34.34375,
    landmarks: [
      {
        key: 'xiecc',
        name: "Xi'an International Convention & Exhibition Centre",
        nameCn: '西安国际会展中心',
        value: '5_831880',
        lng: 109.04766,
        lat: 34.34375,
      },
    ],
    areas: [
      {
        name: 'Bell Tower',
        nameCn: '钟楼',
        tagline: 'inside the walls',
        station: '钟楼',
        why: 'Inside the city walls: the Muslim Quarter, the wall itself to walk or cycle, Lines 2 and 6.',
      },
      {
        name: 'Wild Goose Pagoda',
        nameCn: '大雁塔',
        tagline: 'Tang sights',
        station: '大雁塔',
        why: 'Qujiang: wide avenues, the pagoda fountain show and Tang-themed streets. Calmer than inside the walls.',
      },
      {
        name: 'Xiaozhai',
        nameCn: '小寨',
        tagline: 'shopping hub, good value',
        station: '小寨',
        why: 'A shopping hub full of students where Lines 2 and 3 cross. Good value, with Line 3 running out to Chanba.',
      },
      {
        name: 'Chanba',
        nameCn: '浐灞',
        tagline: 'for the expo, green',
        station: '浐灞中心',
        why: 'A green lakeside district near the Xi\'an International Expo Center, on Line 3. Quiet, well out of the centre.',
      },
    ],
  },
  {
    id: '9',
    slug: 'nanjing',
    name: 'Nanjing',
    nameCn: '南京',
    pinyin: 'nanjing',
    summary: 'The old southern capital on the Yangtze: Ming walls, the Sun Yat-sen Mausoleum on Purple Mountain and plane-tree avenues. The International Expo Centre is in Hexi, the new town west of the centre; Xinjiekou is the downtown hub between the two.',
    tagline: 'Ming walls, Purple Mountain, expo',
    tags: ['fairs', 'history'],
    // 南京国际博览中心 (5_4579996)
    lng: 118.721695,
    lat: 31.998175,
    landmarks: [
      {
        key: 'niec',
        name: 'Nanjing International Expo Centre',
        nameCn: '南京国际博览中心',
        value: '5_4579996',
        lng: 118.721695,
        lat: 31.998175,
      },
      {
        key: 'lukou-airport',
        name: 'Lukou International Airport',
        nameCn: '南京禄口国际机场',
        value: '2_2462',
        lng: 118.87776,
        lat: 31.737257,
      },
    ],
    areas: [
      {
        name: 'Xinjiekou',
        nameCn: '新街口',
        tagline: 'city centre, shopping',
        station: '新街口',
        why: 'The centre: department stores, Lines 1 and 2, everything a short ride away.',
      },
      {
        name: 'Confucius Temple',
        nameCn: '夫子庙',
        tagline: 'lively old town',
        station: '夫子庙',
        why: 'The Qinhuai river old town, lanterns and snacks at night. Lively and touristy.',
      },
      {
        name: 'Hexi',
        nameCn: '河西',
        tagline: 'for the expo, modern',
        station: '奥体东',
        why: 'The modern Hexi district by the Olympic Sports Centre and the Nanjing International Expo Center, on Line 2.',
      },
      {
        name: 'Xuanwu Lake',
        nameCn: '玄武湖',
        tagline: 'lakeside, central',
        station: '玄武门',
        why: 'The lakeside park and the Ming city wall: quiet, yet central on Line 1.',
      },
    ],
  },
  {
    id: '11',
    slug: 'suzhou',
    name: 'Suzhou',
    nameCn: '苏州',
    pinyin: 'suzhou',
    summary: 'Canals and classical gardens half an hour from Shanghai by fast train, beside one of China\'s biggest industrial parks. The International Expo Centre sits by Jinji Lake in that park; the gardens and Pingjiang Road are in the old town to the west.',
    tagline: 'Gardens, canals, industrial park',
    tags: ['fairs', 'history'],
    // 苏州国际博览中心 (5_700724)
    lng: 120.71379,
    lat: 31.330019,
    landmarks: [
      {
        key: 'siec',
        name: 'Suzhou International Expo Centre',
        nameCn: '苏州国际博览中心',
        value: '5_700724',
        lng: 120.71379,
        lat: 31.330019,
      },
      {
        key: 'huaqiao-expo',
        name: 'Huaqiao International Expo Centre',
        nameCn: '花桥国际博览中心',
        value: '5_4735210',
        lng: 121.072945,
        lat: 31.306194,
      },
    ],
    areas: [
      {
        name: 'Pingjiang Road',
        nameCn: '平江路',
        tagline: 'canals and gardens',
        station: '临顿路',
        why: 'Canal lanes in the old town near the classical gardens. Small, characterful places.',
      },
      {
        name: 'Guanqian Street',
        nameCn: '观前街',
        tagline: 'old-town centre',
        station: '乐桥',
        why: 'The old-town centre where Lines 1 and 4 cross: shopping streets and food.',
      },
      {
        name: 'Jinji Lake',
        nameCn: '金鸡湖',
        tagline: 'for the expo, SIP',
        station: '时代广场',
        why: 'Suzhou Industrial Park: lakeside skyline, malls, and the Suzhou International Expo Centre a short walk away.',
      },
      {
        name: 'Shantang Street',
        nameCn: '山塘街',
        tagline: 'canal street',
        station: '山塘街',
        why: 'The postcard canal street toward Tiger Hill, on Line 2. Busy in the evening.',
      },
      {
        name: 'Huaqiao',
        nameCn: '花桥',
        tagline: 'for the Huaqiao expo',
        station: '花桥',
        why: 'For the Huaqiao International Expo Centre, at the end of Shanghai\'s Line 11, so Shanghai is a fair base for it too.',
      },
    ],
  },
  {
    id: '33',
    slug: 'xiamen',
    name: 'Xiamen',
    nameCn: '厦门',
    pinyin: 'xiamen',
    summary: 'An island port on the Taiwan Strait with a long seafront, Gulangyu island and mild winters. The exhibition centre on the east coast hosts CIFIT and the Stone Fair; the old town around Zhongshan Road, by the Gulangyu ferries, is on the far side of the island.',
    tagline: 'Island city, Gulangyu, CIFIT',
    tags: ['fairs', 'beach', 'history'],
    // 厦门国际会展中心 (5_5262)
    lng: 118.19018,
    lat: 24.473322,
    landmarks: [
      {
        // CIFIT (the investment fair) and the Xiamen Stone Fair run here.
        key: 'xicec',
        name: 'Xiamen International Conference & Exhibition Center',
        nameCn: '厦门国际会展中心',
        value: '5_5262',
        lng: 118.19018,
        lat: 24.473322,
      },
      {
        key: 'gaoqi-airport',
        name: 'Xiamen Gaoqi Airport',
        nameCn: '厦门高崎国际机场',
        value: '2_78964',
        lng: 118.14343,
        lat: 24.545189,
      },
    ],
    areas: [
      {
        name: 'Expo area',
        nameCn: '会展片区',
        tagline: 'near the expo',
        station: '软件园二期',
        why: 'Software Park II, on Line 2, is the closest metro stop to the exhibition centre, about 1.5 km away. Modern offices and apartments on the island\'s east side, near the Huandao Road seafront.',
      },
      {
        name: 'Guanyinshan',
        nameCn: '观音山',
        tagline: 'seafront CBD',
        station: '观音山',
        why: 'A newer business district on the east coast with a beach promenade, hotels and restaurants, on Line 2 and about 3 km from the expo.',
      },
      {
        name: 'Zhongshan Road',
        nameCn: '中山路',
        tagline: 'old town, Gulangyu',
        station: '镇海路',
        why: 'The old downtown: an arcaded shopping street, street food and Gulangyu island across the water, on Line 1. Best for sightseeing; the far side of the island from the expo.',
      },
      {
        name: 'Jimei',
        nameCn: '集美学村',
        tagline: 'quieter, across the bay',
        station: '集美学村',
        why: 'Jimei School Village on the mainland: traditional campus buildings and lakes, calmer and often better value than the island, on Line 1.',
      },
    ],
  },
  {
    id: '73',
    slug: 'dongguan',
    name: 'Dongguan',
    nameCn: '东莞',
    pinyin: 'dongguan',
    summary: 'The factory city between Guangzhou and Shenzhen, known for furniture, garments and electronics, and for the Opium War forts at Humen. The Houjie exhibition centre hosts the Famous Furniture Fair; Songshan Lake is its green tech park.',
    tagline: 'Furniture fair, factories',
    tags: ['fairs', 'sourcing'],
    // 国际展览中心 (商圈 8_810475), the Houjie exhibition centre
    lng: 113.6628,
    lat: 22.908443,
    landmarks: [
      {
        // Home of the Famous Furniture Fair (3F) and other trade shows, in Houjie.
        key: 'houjie-expo',
        name: 'Guangdong Modern International Exhibition Center (Houjie)',
        nameCn: '广东现代国际展览中心',
        value: '8_810475',
        lng: 113.6628,
        lat: 22.908443,
      },
      {
        // The high-speed stop between Guangzhou and Shenzhen.
        key: 'humen-station',
        name: 'Humen Railway Station',
        nameCn: '虎门站',
        value: '4_94291',
        lng: 113.67955,
        lat: 22.866655,
      },
    ],
    areas: [
      {
        name: 'Houjie',
        nameCn: '厚街',
        tagline: 'walk to the furniture fair',
        station: '展览中心',
        why: 'The town around the exhibition centre, half a kilometre from the Exhibition Center stop on Line 2. Furniture showrooms and factories all around; most stays here are for the fairs.',
      },
      {
        name: 'Humen',
        nameCn: '虎门',
        tagline: 'fast trains, garments',
        station: '虎门火车站',
        why: 'By Humen station: high-speed trains to Guangzhou and Shenzhen, Line 2 to the exhibition centre, and Humen\'s garment wholesale markets nearby.',
      },
      {
        name: 'City centre',
        nameCn: '中心广场',
        tagline: 'malls, hotels, Line 2',
        station: '中心广场',
        why: 'Dongguan\'s modern centre around Central Square: malls, hotels and restaurants, with Line 2 running out to the exhibition centre and Humen.',
      },
      {
        name: 'Songshan Lake',
        nameCn: '松山湖',
        tagline: 'green tech park',
        station: '松山湖',
        why: 'The lakeside high-tech park, home to big tech campuses: quiet, green and modern, best for visits to companies based there.',
      },
    ],
  },
  {
    id: '68',
    slug: 'foshan',
    name: 'Foshan',
    nameCn: '佛山',
    pinyin: 'foshan',
    summary: 'Guangzhou\'s western neighbour, joined to it by metro: home of Cantonese cooking and kung fu, and of China\'s furniture and lighting trade. Tanzhou in Shunde hosts the fairs; Lecong\'s furniture malls stretch for kilometres.',
    tagline: 'Furniture and lighting, kung fu',
    tags: ['fairs', 'sourcing', 'food'],
    // 潭洲国际会展中心-B区 (5_68512005)
    lng: 113.17388,
    lat: 22.953432,
    landmarks: [
      {
        key: 'tanzhou-expo',
        name: 'Tanzhou International Convention & Exhibition Center',
        nameCn: '潭洲国际会展中心',
        value: '5_68512005',
        lng: 113.17388,
        lat: 22.953432,
      },
      {
        // Lecong, the furniture market town.
        key: 'louvre-furniture',
        name: 'Louvre International Furniture Expo Center (Lecong)',
        nameCn: '罗浮宫国际家居博览中心',
        value: '5_93447',
        lng: 113.09611,
        lat: 22.95061,
      },
      {
        key: 'shadi-airport',
        name: 'Foshan Shadi Airport',
        nameCn: '佛山沙堤机场',
        value: '2_2457',
        lng: 113.08248,
        lat: 23.087008,
      },
    ],
    areas: [
      {
        name: 'Zumiao',
        nameCn: '祖庙',
        tagline: 'old town, Guangfo line',
        station: '祖庙',
        why: 'Old Foshan around the Ancestral Temple and the restored lanes of Lingnan Tiandi, with Cantonese food and the Guangfo line straight into Guangzhou.',
      },
      {
        name: 'Qiandenghu',
        nameCn: '千灯湖',
        tagline: 'lakeside CBD',
        station: '千灯湖',
        why: 'Nanhai\'s lakeside business district on the Guangfo line, a few stops from Guangzhou: modern towers, parks and malls.',
      },
      {
        name: 'Tanzhou Expo',
        nameCn: '潭洲会展',
        tagline: 'walk to the expo',
        station: '潭洲会展',
        why: 'The Tanzhou Expo stop on Line 3 is at the exhibition centre\'s door, in Shunde\'s Beijiao, a manufacturing district with little else around.',
      },
      {
        name: 'Shunde',
        nameCn: '大良',
        tagline: 'food capital, old centre',
        station: '大良钟楼',
        why: 'Shunde\'s old centre, the home of Cantonese cooking: Qinghui Garden and food streets, on Line 3 down to the Tanzhou expo.',
      },
    ],
  },
  {
    // Yiwu is a county-level city inside Jinhua, and Tujia lists it under Jinhua (113),
    // so the city is Jinhua and Yiwu supplies the anchors.
    id: '113',
    slug: 'yiwu',
    name: 'Yiwu (Jinhua)',
    nameCn: '金华',
    pinyin: 'jinhua',
    summary: 'The world\'s biggest small-commodities market, with tens of thousands of wholesale stalls, a busy night market and Middle Eastern food streets. Tujia files Yiwu under Jinhua, so a search covers the whole prefecture; the areas below keep you in Yiwu.',
    tagline: 'The small-commodities market',
    tags: ['sourcing', 'fairs'],
    // 义乌国际商贸城 (17_2564458)
    lng: 120.11349,
    lat: 29.340948,
    landmarks: [
      {
        // The small-commodities market: five districts of wholesale stalls.
        key: 'yiwu-market',
        name: 'Yiwu International Trade City',
        nameCn: '义乌国际商贸城',
        value: '17_2564458',
        lng: 120.11349,
        lat: 29.340948,
      },
      {
        key: 'yiwu-expo',
        name: 'Yiwu International Expo Center',
        nameCn: '义乌国际博览中心',
        value: '5_766117',
        lng: 120.119736,
        lat: 29.319822,
      },
      {
        key: 'yiwu-station',
        name: 'Yiwu Railway Station',
        nameCn: '义乌火车站',
        value: '4_1101997',
        lng: 120.0501,
        lat: 29.38396,
      },
    ],
    areas: [
      {
        name: 'Trade City',
        nameCn: '国际商贸城',
        tagline: 'walk to the market',
        station: '国际商贸城',
        why: 'Beside the International Trade City, a short walk to the stalls each morning. Mostly business hotels and apartments; quiet once the market closes.',
      },
      {
        name: 'Old centre',
        nameCn: '绣湖',
        tagline: 'night market, food',
        station: '绣湖',
        why: 'Yiwu\'s old centre around Xiuhu Park, close to the Binwang night market and the busiest restaurant streets, including the Middle Eastern places foreign buyers favour.',
      },
      {
        name: 'Expo area',
        nameCn: '国际博览中心',
        tagline: 'for the Yiwu fairs',
        station: '浙医四院',
        why: 'Between the Expo Center, where the Yiwu fairs run, and the Trade City, both about 2 km away, on the Jinyidong line.',
      },
      {
        name: 'Yiwu station',
        nameCn: '义乌站',
        tagline: 'trains to Hangzhou',
        station: '义乌高铁站',
        why: 'At the high-speed station: trains to Hangzhou in well under an hour and to Shanghai in about two, and the Jinyidong line into town.',
      },
    ],
  },
  {
    id: '64',
    slug: 'harbin',
    name: 'Harbin',
    nameCn: '哈尔滨',
    pinyin: 'haerbin',
    summary: 'China\'s far-north city of Russian-era streets and the Ice and Snow World, open each winter from late December, when nights reach −25 °C. Central Avenue in the old town is the classic base; the convention centre in the east hosts the summer trade fair, and the fast trains run from Harbin West.',
    tagline: 'Ice and Snow World, Russian streets',
    tags: ['history', 'nature'],
    // 哈尔滨冰雪大世界 (5_91101)
    lng: 126.569,
    lat: 45.78295,
    landmarks: [
      {
        // The winter ice-sculpture park on Sun Island, open late December to February.
        key: 'ice-world',
        name: 'Harbin Ice and Snow World',
        nameCn: '哈尔滨冰雪大世界',
        value: '5_91101',
        lng: 126.569,
        lat: 45.78295,
      },
      {
        // The China-Harbin International Economic and Trade Fair runs here each summer.
        key: 'harbin-expo',
        name: 'Harbin International Convention & Exhibition Center',
        nameCn: '哈尔滨国际会展中心',
        value: '5_443034',
        lng: 126.70935,
        lat: 45.76028,
      },
      {
        key: 'central-avenue',
        name: 'Central Avenue',
        nameCn: '中央大街',
        value: '5_91027',
        lng: 126.62498,
        lat: 45.78147,
      },
      {
        // High-speed trains to Beijing and Shenyang.
        key: 'harbin-west',
        name: 'Harbin West Railway Station',
        nameCn: '哈尔滨西站',
        value: '4_3814',
        lng: 126.58435,
        lat: 45.713,
      },
      {
        key: 'taiping-airport',
        name: 'Taiping International Airport',
        nameCn: '太平机场',
        value: '2_759259',
        lng: 126.25787,
        lat: 45.632206,
      },
    ],
    areas: [
      {
        name: 'Central Avenue',
        nameCn: '中央大街',
        tagline: 'Russian old town',
        station: '中央大街',
        why: 'The pedestrian street of baroque and Russian façades, St Sophia Cathedral and the Songhua riverfront, on Line 2. The most atmospheric base, two stops from the Ice and Snow World.',
      },
      {
        name: 'Songbei',
        nameCn: '松北',
        tagline: 'by the ice park',
        station: '冰雪大世界',
        why: 'Songbei, across the Songhua from the old town: the ice park is a short walk from its own Line 2 stop. Newer and quieter, handy for evening visits when the sculptures are lit.',
      },
      {
        name: 'Harbin Station',
        nameCn: '哈尔滨站',
        tagline: 'trains, cheaper',
        station: '哈尔滨站',
        why: 'Around the main railway station and the Gogol Street shops in Nangang, on Line 2. Practical for trains and usually cheaper than the old town.',
      },
      {
        name: 'Harbin West',
        nameCn: '哈尔滨西站',
        tagline: 'fast trains',
        station: '哈尔滨西站',
        why: 'The modern district around the high-speed station and Wanda Plaza, on Line 3. Best for an early train; far from the old town.',
      },
      {
        name: 'Expo area',
        nameCn: '会展中心',
        tagline: 'summer trade fair',
        station: '会展中心',
        why: 'Beside the convention centre and the provincial government in eastern Nangang, on Line 3. For fairs and business visits; the old town is 25 minutes away.',
      },
    ],
  },
  {
    id: '1',
    slug: 'sanya',
    name: 'Sanya',
    nameCn: '三亚',
    pinyin: 'sanya',
    summary: 'Hainan\'s tropical beach resort, China\'s warmest winter escape and a duty-free shopping hub, with big conference hotels. Sanya Bay is the long city beach, Dadonghai the lively central one; Yalong Bay and Haitang Bay hold the resorts further east.',
    tagline: 'Tropical beaches and resorts',
    tags: ['beach'],
    // 三亚湾 (5_30276187)
    lng: 109.49051,
    lat: 18.273952,
    landmarks: [
      {
        key: 'sanya-bay',
        name: 'Sanya Bay',
        nameCn: '三亚湾',
        value: '5_30276187',
        lng: 109.49051,
        lat: 18.273952,
      },
      {
        key: 'phoenix-airport',
        name: 'Sanya Phoenix International Airport',
        nameCn: '三亚凤凰国际机场',
        value: '2_808729',
        lng: 109.42116,
        lat: 18.309395,
      },
      {
        // Round-the-island high-speed trains to Haikou.
        key: 'sanya-station',
        name: 'Sanya Railway Station',
        nameCn: '三亚火车站',
        value: '4_808786',
        lng: 109.4993,
        lat: 18.30214,
      },
    ],
    // No metro: each area is anchored on a place from the taxonomy instead of a station.
    areas: [
      {
        name: 'Dadonghai',
        nameCn: '大东海',
        tagline: 'lively central beach',
        place: { value: '8_61887', lng: 109.529755, lat: 18.229273 }, // 大东海
        why: 'A sheltered beach between the city and the resorts, ringed with restaurants, bars and apartments. Lively and walkable, with buses and taxis everywhere.',
      },
      {
        name: 'Sanya Bay',
        nameCn: '三亚湾',
        tagline: 'city beach, sunsets',
        place: { value: '8_61879', lng: 109.500984, lat: 18.264772 }, // 三亚湾椰梦长廊
        why: 'The coconut-lined promenade facing the sunset, close to the city centre, the night markets and the airport. Plenty of apartments with sea views.',
      },
      {
        name: 'Yalong Bay',
        nameCn: '亚龙湾',
        tagline: 'resorts, clear sea',
        place: { value: '8_61881', lng: 109.65199, lat: 18.236607 }, // 亚龙湾
        why: 'The clearest water and the big international resort hotels, 25 km east of the city. Self-contained and quiet; taxis for everything else.',
      },
      {
        name: 'Haitang Bay',
        nameCn: '海棠湾',
        tagline: 'resorts, duty-free',
        place: { value: '8_61889', lng: 109.75753, lat: 18.377083 }, // 海棠湾
        why: 'The newest resort strip, with Atlantis and the giant duty-free mall. Far from the city, best for a resort stay rather than exploring.',
      },
    ],
  },
  {
    id: '255',
    slug: 'haikou',
    name: 'Haikou',
    nameCn: '海口',
    pinyin: 'haikou',
    summary: 'Hainan\'s capital on the island\'s north coast, with arcaded qilou streets, the ferries to the mainland and the convention centre that hosts the China International Consumer Products Expo. Quieter and cheaper than Sanya.',
    tagline: 'Old arcades, Consumer Products Expo',
    tags: ['beach', 'fairs', 'food'],
    // 海南国际会议展览中心 (5_461069)
    lng: 110.199,
    lat: 20.063295,
    landmarks: [
      {
        // Home of the China International Consumer Products Expo (CICPE).
        key: 'hicec',
        name: 'Hainan International Convention & Exhibition Center',
        nameCn: '海南国际会议展览中心',
        value: '5_461069',
        lng: 110.199,
        lat: 20.063295,
      },
      {
        key: 'meilan-airport',
        name: 'Meilan International Airport',
        nameCn: '美兰机场',
        value: '2_2460',
        lng: 110.47293,
        lat: 19.94831,
      },
      {
        key: 'haikou-east',
        name: 'Haikou East Railway Station',
        nameCn: '海口东火车站',
        value: '4_106009',
        lng: 110.349495,
        lat: 19.989668,
      },
    ],
    // No metro: each area is anchored on a place from the taxonomy instead of a station.
    areas: [
      {
        name: 'West Coast',
        nameCn: '西海岸',
        tagline: 'beach, by the expo',
        place: { value: '8_105930', lng: 110.20668, lat: 20.052128 }, // 西海岸/会展中心/五源河
        why: 'The western seafront around the convention centre and Wuyuan River: beach promenade, newer apartments, and the expo on the doorstep.',
      },
      {
        name: 'Qilou old town',
        nameCn: '骑楼老街',
        tagline: 'arcades, food',
        place: { value: '8_68276997', lng: 110.34879, lat: 20.048462 }, // 世纪大桥/骑楼老街/解放西
        why: 'The restored arcaded streets by the Century Bridge: Nanyang-style shophouses, Hainanese food and the old port, in the middle of the city.',
      },
      {
        name: 'Haidian Island',
        nameCn: '海甸岛',
        tagline: 'riverside, local',
        place: { value: '8_105933', lng: 110.344986, lat: 20.064936 }, // 海甸岛/海南大学
        why: 'An island district across the river from the centre, home to Hainan University: everyday Haikou, riverside walks and good-value stays.',
      },
      {
        name: 'City centre',
        nameCn: '市中心',
        tagline: 'malls, duty-free',
        place: { value: '8_812311', lng: 110.35529, lat: 20.02449 }, // 省政府/市中心/日月广场免税店
        why: 'Around the government district and Riyue Square, with the city\'s duty-free mall. Central for taxis to the airport, the station and the expo.',
      },
    ],
  },
  {
    id: '32',
    slug: 'guilin',
    name: 'Guilin',
    nameCn: '桂林',
    pinyin: 'guilin',
    summary: 'Karst peaks along the Li River. Guilin city has Elephant Trunk Hill and the lakes; most visitors also spend a few nights in Yangshuo, about an hour south, for the river, cycling along the Yulong and the 20-yuan-note view at Xingping.',
    tagline: 'Karst peaks, Li River, Yangshuo',
    tags: ['nature'],
    // 象鼻山景区 (5_78106)
    lng: 110.30257,
    lat: 25.274603,
    landmarks: [
      {
        key: 'elephant-hill',
        name: 'Elephant Trunk Hill',
        nameCn: '象鼻山景区',
        value: '5_78106',
        lng: 110.30257,
        lat: 25.274603,
      },
      {
        // Yangshuo is a county of Guilin; Tujia lists it under the city.
        key: 'yangshuo-west-street',
        name: 'Yangshuo West Street',
        nameCn: '阳朔西街',
        value: '5_757018',
        lng: 110.50109,
        lat: 24.780962,
      },
      {
        key: 'liangjiang-airport',
        name: 'Liangjiang International Airport',
        nameCn: '桂林两江国际机场',
        value: '2_757033',
        lng: 110.05304,
        lat: 25.222225,
      },
      {
        key: 'guilin-north',
        name: 'Guilin North Railway Station',
        nameCn: '桂林北火车站',
        value: '4_78181',
        lng: 110.3084,
        lat: 25.33537,
      },
    ],
    // No metro: each area is anchored on a place from the taxonomy instead of a station.
    areas: [
      {
        name: 'City centre',
        nameCn: '两江四湖',
        tagline: 'lakes, Elephant Hill',
        place: { value: '8_78018', lng: 110.30176, lat: 25.283472 }, // 城中心/象鼻山/两江四湖
        why: 'Guilin\'s centre around the Two Rivers and Four Lakes, with Elephant Trunk Hill, the night cruises and Zhengyang pedestrian street within walking distance.',
      },
      {
        name: 'Yangshuo',
        nameCn: '阳朔西街',
        tagline: 'bars, river trips',
        place: { value: '8_810151', lng: 110.50109, lat: 24.780962 }, // 西街/阳朔公园商业区
        why: 'Yangshuo town\'s busy centre: West Street\'s bars and restaurants, bike hire, and the base for Li River boats. Noisy at night.',
      },
      {
        name: 'Yulong River',
        nameCn: '遇龙河',
        tagline: 'countryside, cycling',
        place: { value: '8_810235', lng: 110.497574, lat: 24.740482 }, // 遇龙河国家级旅游度假区
        why: 'Guesthouses among rice fields and karst peaks outside Yangshuo, by the bamboo-raft river. The quiet, scenic choice; you will want a bike or taxi.',
      },
      {
        name: 'Xingping',
        nameCn: '兴坪古镇',
        tagline: 'quiet Li River village',
        place: { value: '5_4265', lng: 110.53895, lat: 24.923286 }, // 兴坪古镇
        why: 'An old river town upstream of Yangshuo, by the 20-yuan-note view. Calm evenings and early-morning river light.',
      },
    ],
  },
  {
    id: '31',
    slug: 'kunming',
    name: 'Kunming',
    nameCn: '昆明',
    pinyin: 'kunming',
    summary: 'Yunnan\'s \'Spring City\', mild all year at 1,900 m: Green Lake, Dianchi Lake, and the gateway to Dali, Lijiang and Xishuangbanna. The China–South Asia Expo runs at the Dianchi convention centre; fast trains leave from Kunming South, far out in Chenggong.',
    tagline: 'Spring City, gateway to Yunnan',
    tags: ['nature', 'fairs', 'food'],
    // 昆明滇池国际会展中心 (8_77635)
    lng: 102.71432,
    lat: 24.94825,
    landmarks: [
      {
        // China–South Asia Expo venue.
        key: 'dianchi-expo',
        name: 'Dianchi International Convention & Exhibition Center',
        nameCn: '昆明滇池国际会展中心',
        value: '8_77635',
        lng: 102.71432,
        lat: 24.94825,
      },
      {
        key: 'green-lake',
        name: 'Green Lake Park',
        nameCn: '翠湖公园',
        value: '5_3947',
        lng: 102.71017,
        lat: 25.054743,
      },
      {
        // High-speed trains to Dali, Lijiang and the rest of China.
        key: 'kunming-south',
        name: 'Kunming South Railway Station',
        nameCn: '昆明南站',
        value: '4_10198',
        lng: 102.868996,
        lat: 24.876596,
      },
      {
        key: 'changshui-airport',
        name: 'Changshui International Airport',
        nameCn: '昆明长水国际机场',
        value: '2_77902',
        lng: 102.93866,
        lat: 25.106382,
      },
    ],
    areas: [
      {
        name: 'Green Lake',
        nameCn: '翠湖',
        tagline: 'old centre, lakeside',
        station: '华山西路',
        why: 'The leafy old centre around Green Lake, with the university quarter\'s cafés and the gulls in winter. The nicest place to stay, on Line 5.',
      },
      {
        name: 'Nanping Street',
        nameCn: '南屏步行街',
        tagline: 'shops, food',
        station: '五一路',
        why: 'The pedestrian heart of the old city, by the Jinma Biji arches: shops, Yunnan food and the Lines 3 and 5 interchange.',
      },
      {
        name: 'Expo area',
        nameCn: '滇池会展',
        tagline: 'by the expo',
        station: '滇池国际会展中心',
        why: 'Next to the convention centre on Line 5, near the Dianchi shore. Best for the expo; quiet in the evening.',
      },
      {
        name: 'Kunming South',
        nameCn: '昆明南站',
        tagline: 'fast trains',
        station: '昆明南火车站',
        why: 'By the high-speed station in Chenggong, on Lines 1 and 4. Only worth it for an early train: the centre is 40 minutes away.',
      },
    ],
  },
  {
    id: '36',
    slug: 'dali',
    name: 'Dali',
    nameCn: '大理',
    pinyin: 'dali',
    summary: 'The walled old town under the Cangshan range, beside Erhai Lake, at 2,000 m. Stay in the old town for its lanes and cafés, or by the lake at Caicun or Shuanglang for the views; the station and the airport are in Xiaguan, south of the lake.',
    tagline: 'Old town and Erhai Lake',
    tags: ['nature', 'history'],
    // 大理古城 (8_20)
    lng: 100.17163,
    lat: 25.701141,
    landmarks: [
      {
        key: 'dali-old-town',
        name: 'Dali Old Town',
        nameCn: '大理古城',
        value: '8_20',
        lng: 100.17163,
        lat: 25.701141,
      },
      {
        // Fast trains to Kunming and Lijiang.
        key: 'dali-station',
        name: 'Dali Railway Station',
        nameCn: '大理站',
        value: '4_3677',
        lng: 100.25659,
        lat: 25.594997,
      },
      {
        key: 'dali-airport',
        name: 'Dali Airport',
        nameCn: '大理凤仪机场',
        value: '2_757345',
        lng: 100.32785,
        lat: 25.652288,
      },
    ],
    // No metro: each area is anchored on a place from the taxonomy instead of a station.
    areas: [
      {
        name: 'Old town',
        nameCn: '大理古城',
        tagline: 'walled town, cafés',
        place: { value: '8_20', lng: 100.17163, lat: 25.701141 }, // 大理古城
        why: 'Inside the walls: stone lanes, guesthouses with courtyards, cafés and Bai architecture. The most convenient base, a short ride from the lake.',
      },
      {
        name: 'Caicun',
        nameCn: '才村',
        tagline: 'lakeside, near town',
        place: { value: '8_79058', lng: 100.200485, lat: 25.725004 }, // 才村/龙龛码头
        why: 'A village on the Erhai shore a few kilometres from the old town, by the lakeside cycling path. Water views with the old town close by.',
      },
      {
        name: 'Shuanglang',
        nameCn: '双廊',
        tagline: 'lake views, east shore',
        place: { value: '8_79051', lng: 100.19736, lat: 25.912544 }, // 双廊风景区
        why: 'A fishing village turned boutique-hotel strip on the east shore, facing the Cangshan range. Spectacular views; about an hour\'s drive from the station.',
      },
      {
        name: 'Xizhou',
        nameCn: '喜洲古镇',
        tagline: 'Bai village, rice fields',
        place: { value: '8_810337', lng: 100.13722, lat: 25.856047 }, // 喜洲古镇
        why: 'An old Bai merchant town among rice fields north of the old town, known for its courtyard mansions and baba flatbread. Calm and rural.',
      },
    ],
  },
  {
    id: '12',
    slug: 'lijiang',
    name: 'Lijiang',
    nameCn: '丽江',
    pinyin: 'lijiang',
    summary: 'The Naxi old town of canals and wooden houses at 2,400 m, below Jade Dragon Snow Mountain. Dayan, the main old town, is lively and crowded; Shuhe and Baisha are quieter; Lugu Lake is a long drive north.',
    tagline: 'Naxi old town, snow mountain',
    tags: ['history', 'nature'],
    // 丽江古城 (5_67599)
    lng: 100.24205,
    lat: 26.876465,
    landmarks: [
      {
        key: 'lijiang-old-town',
        name: 'Lijiang Old Town',
        nameCn: '丽江古城',
        value: '5_67599',
        lng: 100.24205,
        lat: 26.876465,
      },
      {
        key: 'jade-dragon',
        name: 'Jade Dragon Snow Mountain',
        nameCn: '玉龙雪山度假区',
        value: '8_67555',
        lng: 100.26128,
        lat: 27.097145,
      },
      {
        key: 'lijiang-station',
        name: 'Lijiang Railway Station',
        nameCn: '丽江火车站',
        value: '4_67750',
        lng: 100.25881,
        lat: 26.816599,
      },
      {
        key: 'sanyi-airport',
        name: 'Lijiang Sanyi International Airport',
        nameCn: '丽江三义国际机场',
        value: '2_755476',
        lng: 100.25304,
        lat: 26.677172,
      },
    ],
    // No metro: each area is anchored on a place from the taxonomy instead of a station.
    areas: [
      {
        name: 'Dayan old town',
        nameCn: '丽江古城',
        tagline: 'the main old town',
        place: { value: '8_67550', lng: 100.24205, lat: 26.876465 }, // 丽江古城
        why: 'The canal-lined Naxi town: courtyard guesthouses, Sifang Square and endless lanes. Busy and lively; cars stay outside, so expect to carry bags in.',
      },
      {
        name: 'Shuhe',
        nameCn: '束河古镇',
        tagline: 'quieter old town',
        place: { value: '8_67553', lng: 100.21389, lat: 26.921005 }, // 束河古镇
        why: 'A smaller old town 4 km north-west of Dayan, with streams, cafés and calmer evenings. Closer to the road to the snow mountain.',
      },
      {
        name: 'Baisha',
        nameCn: '白沙古镇',
        tagline: 'village, mountain views',
        place: { value: '5_755479', lng: 100.22471, lat: 26.96009 }, // 白沙古镇
        why: 'A Naxi village at the foot of Jade Dragon Snow Mountain, with old murals and a few courtyard stays. Peaceful and rural.',
      },
      {
        name: 'City centre',
        nameCn: '丽江市区',
        tagline: 'modern, cheaper',
        place: { value: '8_67549', lng: 100.23234, lat: 26.883196 }, // 丽江市区
        why: 'The modern town around the old town: cheaper hotels, supermarkets and easy taxis, ten minutes from the old town gates.',
      },
    ],
  },
  {
    id: '8',
    slug: 'qingdao',
    name: 'Qingdao',
    nameCn: '青岛',
    pinyin: 'qingdao',
    summary: 'A seaside city of German-era streets, beaches and Tsingtao beer. Shinan along the coast, from Zhanqiao Pier to May Fourth Square, is the place to stay; the convention centre is by Shilaoren beach, and the new Jiaodong airport is far out to the north-west.',
    tagline: 'Beaches, German streets, beer',
    tags: ['beach', 'history', 'food'],
    // 栈桥 (5_63595)
    lng: 120.32478,
    lat: 36.067577,
    landmarks: [
      {
        key: 'zhanqiao',
        name: 'Zhanqiao Pier',
        nameCn: '栈桥',
        value: '5_63595',
        lng: 120.32478,
        lat: 36.067577,
      },
      {
        key: 'qingdao-expo',
        name: 'Qingdao International Convention Center',
        nameCn: '国际会展中心/石老人海水浴场',
        value: '8_809275',
        lng: 120.480644,
        lat: 36.109573,
      },
      {
        key: 'jiaodong-airport',
        name: 'Jiaodong International Airport',
        nameCn: '胶东国际机场',
        value: '2_30237283',
        lng: 120.099594,
        lat: 36.36853,
      },
      {
        key: 'qingdao-north',
        name: 'Qingdao North Railway Station',
        nameCn: '青岛火车北站',
        value: '4_64082',
        lng: 120.3813,
        lat: 36.17535,
      },
    ],
    areas: [
      {
        name: 'Zhanqiao',
        nameCn: '栈桥',
        tagline: 'old town, the pier',
        station: '青岛站',
        why: 'The old German quarter by the pier and Qingdao Station: the cathedral, Zhongshan Road and the seafront, on Lines 1 and 3.',
      },
      {
        name: 'Badaguan',
        nameCn: '八大关',
        tagline: 'villas, quiet beaches',
        station: '汇泉广场',
        why: 'Tree-lined streets of 1930s villas by the First Bathing Beach, on Line 3. The prettiest part of the coast and calm at night.',
      },
      {
        name: 'May Fourth Square',
        nameCn: '五四广场',
        tagline: 'modern seafront',
        station: '五四广场',
        why: 'The modern waterfront by the Olympic Sailing Centre, with malls and night views, where Lines 2, 3 and 8 meet.',
      },
      {
        name: 'Taidong',
        nameCn: '台东',
        tagline: 'beer street, markets',
        station: '台东',
        why: 'The busy local shopping district with the Tsingtao Beer Street and museum, on Lines 1 and 2. Good value and full of food.',
      },
      {
        name: 'Expo area',
        nameCn: '会展中心',
        tagline: 'fairs, Shilaoren beach',
        station: '会展中心',
        why: 'Next to the convention centre and Shilaoren beach in Laoshan, on Line 11 and a short walk from Line 2. Good for a fair with a swim; the old town is 40 minutes away.',
      },
    ],
  },
  {
    id: '342',
    slug: 'zhangjiajie',
    name: 'Zhangjiajie',
    nameCn: '张家界',
    pinyin: 'zhangjiajie',
    summary: 'The sandstone pillar forests of Wulingyuan, which inspired Avatar\'s floating mountains, plus Tianmen Mountain right above the city. Stay in Wulingyuan for the national park gates, or in the city for Tianmen Mountain and the trains.',
    tagline: 'Avatar mountains, Tianmen',
    tags: ['nature'],
    // 张家界国家森林公园 (5_753280)
    lng: 110.47145,
    lat: 29.360682,
    landmarks: [
      {
        key: 'forest-park',
        name: 'Zhangjiajie National Forest Park',
        nameCn: '张家界国家森林公园',
        value: '5_753280',
        lng: 110.47145,
        lat: 29.360682,
      },
      {
        // The cable car starts in the city centre.
        key: 'tianmen-cableway',
        name: 'Tianmen Mountain Cableway',
        nameCn: '天门山索道',
        value: '5_109731',
        lng: 110.490326,
        lat: 29.118088,
      },
      {
        key: 'zhangjiajie-west',
        name: 'Zhangjiajie West Railway Station',
        nameCn: '张家界西站',
        value: '4_455149',
        lng: 110.47002,
        lat: 29.17341,
      },
      {
        key: 'hehua-airport',
        name: 'Hehua International Airport',
        nameCn: '张家界荷花国际机场',
        value: '2_798910',
        lng: 110.45377,
        lat: 29.107681,
      },
    ],
    // No metro: each area is anchored on a place from the taxonomy instead of a station.
    areas: [
      {
        name: 'Wulingyuan',
        nameCn: '武陵源',
        tagline: 'by the park gates',
        place: { value: '8_812839', lng: 110.4698, lat: 29.355856 }, // 武陵源/森林公园景区
        why: 'The town at the gates of the national park, 40 minutes from the city: start early, beat the crowds, and come back to dinner without a long ride.',
      },
      {
        name: 'City centre',
        nameCn: '张家界市区',
        tagline: 'Tianmen, trains',
        place: { value: '8_812836', lng: 110.48588, lat: 29.120916 }, // 张家界市区
        why: 'Downtown Zhangjiajie, where the Tianmen Mountain cable car starts and the stations are. Best for Tianmen and onward travel.',
      },
      {
        name: 'Dayong old town',
        nameCn: '大庸古城',
        tagline: 'night sights',
        place: { value: '8_68332350', lng: 110.46296, lat: 29.150377 }, // 七十二奇楼/大庸古城
        why: 'The rebuilt old town and the Seventy-Two Strange Towers in the city: lit up at night, with restaurants all around.',
      },
    ],
  },
];

/**
 * Splice a city's `extraStations` into its generated catalog, onto the line they
 * belong to. Called from `index.ts` for every city, so the generated files stay pure
 * Tujia output and a regeneration can never drop the fix. The added stations carry
 * an empty `value`: there is no Tujia filter id to search them by.
 */
export function withExtraStations(cityId: string, catalog: Catalog): Catalog {
  const extras = BY_ID.get(cityId)?.extraStations;
  if (!extras?.length) return catalog;
  const metroLines = catalog.metroLines.map((line) => {
    const add = extras.filter((x) => x.line === line.cn && !line.stations.some((s) => s.cn === x.cn));
    if (!add.length) return line; // Tujia has caught up, or the line is not this one
    return {
      ...line,
      stations: [...line.stations, ...add.map(({ cn, en, lng, lat }) => ({ value: '', cn, en, lng, lat }))],
    };
  });
  return { ...catalog, metroLines };
}

export const DEFAULT_CITY_ID = '45';

const BY_ID = new Map(CITIES.map((c) => [c.id, c]));
const BY_SLUG = new Map(CITIES.map((c) => [c.slug, c]));
const BY_NAME = new Map(CITIES.map((c) => [c.name.toLowerCase(), c]));
const BY_NAME_CN = new Map(CITIES.map((c) => [c.nameCn, c]));

/**
 * Look a city up by id, slug, English name, or Chinese name. Undefined when
 * unsupported. The trailing 市 ("city") is stripped, because payload fields spell it
 * both ways — the detail endpoint returns 深圳市 where search items return 深圳.
 */
export function findCity(key: string | undefined | null): City | undefined {
  if (!key) return undefined;
  const k = String(key).trim();
  return (
    BY_ID.get(k) ||
    BY_SLUG.get(k.toLowerCase()) ||
    BY_NAME.get(k.toLowerCase()) ||
    BY_NAME_CN.get(k) ||
    BY_NAME_CN.get(k.replace(/市$/, ''))
  );
}

/** Look a city up, falling back to the default rather than throwing. */
export function cityOrDefault(key: string | undefined | null): City {
  return findCity(key) || BY_ID.get(DEFAULT_CITY_ID)!;
}

/**
 * Resolve a distance anchor. An unknown key falls back to the city's default rather
 * than silently disabling the filter, which would return unfiltered results.
 */
export function resolveLandmark(
  city: City,
  key?: string | null
): Landmark | null {
  if (!city.landmarks.length) return null;
  if (!key) return city.landmarks[0];
  return city.landmarks.find((l) => l.key === key) || city.landmarks[0];
}
