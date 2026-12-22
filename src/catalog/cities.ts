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
   */
  station: string;
  /** One or two sentences: what the area is like and who it suits. */
  why: string;
}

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
  lng: number;
  lat: number;
  /** First entry is the default anchor for distance filtering. Never empty. */
  landmarks: Landmark[];
  /** Where to stay, best all-round pick first. */
  areas: Area[];
  extraStations?: ExtraStation[];
}

export const CITIES: City[] = [
  {
    id: '45',
    slug: 'guangzhou',
    name: 'Guangzhou',
    nameCn: '广州',
    pinyin: 'guangzhou',
    summary: 'Southern China\'s trading capital and home of the Canton Fair, held every spring and autumn at the Pazhou complex. Fair visitors stay in Pazhou or Kecun, a few metro stops away; Zhujiang New Town and Beijing Road suit longer stays.',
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
    summary: 'China\'s electronics and tech hub, across the border from Hong Kong. The biggest shows run at Shenzhen World in Bao\'an, near the airport and about 30 km from downtown Futian and Luohu, where most listings are.',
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
    summary: 'China\'s largest city and financial centre. The NECC in Hongqiao hosts the biggest fairs, including the Import Expo, and SNIEC in Pudong most of the rest; Jing\'an, People\'s Square and the French Concession are a metro ride from both.',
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
    summary: 'The capital: imperial palaces, hutongs and government business. Trade shows run at the New China International Exhibition Centre in Shunyi, out by the Capital airport and far from Wangfujing, Sanlitun and the hutongs.',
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
    summary: 'A steep river city where the Yangtze meets the Jialing, known for hotpot, night views and monorails through buildings. The International Expo Centre is at Yuelai in the north; Jiefangbei is the old centre.',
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
    summary: 'Sichuan\'s capital: teahouses, pandas and some of China\'s best food. Fairs run at Century City in the south and the Western China Expo City further out, both on Line 1; Chunxi Road and Kuanzhai Alley are the lively centre.',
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
    summary: 'Alibaba\'s home town, built around West Lake. The International Expo Centre is across the Qiantang River in Xiaoshan; the lake shore and Wulin Square are the classic places to stay, Qianjiang New Town the business one.',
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
    summary: 'The ancient capital at the start of the Silk Road: city walls, the Bell Tower and the Terracotta Army an hour east. Stay inside the walls for the sights; Chanba, in the east, is the expo district.',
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
    summary: 'The old southern capital on the Yangtze, with Ming walls, plane-tree avenues and Purple Mountain. The International Expo Centre is in Hexi, the new town west of the centre; Xinjiekou is the downtown hub.',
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
    summary: 'Canals and classical gardens half an hour from Shanghai by fast train, plus a large industrial park. The International Expo Centre sits by Jinji Lake in that park; Huaqiao, on the Shanghai border, has its own expo centre.',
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
    summary: 'An island port on the Taiwan Strait, with a long seafront, Gulangyu island and mild winters. The exhibition centre on the east coast hosts CIFIT and the Stone Fair; the old town around Zhongshan Road is on the far side of the island.',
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
    summary: 'The factory city between Guangzhou and Shenzhen, known for furniture, garments and electronics. The Houjie exhibition centre hosts the Famous Furniture Fair; Humen has the high-speed station and the garment markets.',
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
    summary: 'The world\'s biggest small-commodities market: tens of thousands of wholesale stalls in the International Trade City. Tujia files Yiwu under Jinhua, so a search covers the whole prefecture; the areas below keep you in Yiwu.',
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
