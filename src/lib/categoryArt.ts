/**
 * Category photography for business listings. These are owned local images used as art for a CATEGORY of business,
 * never as a photo of the listed business itself: render them with empty alt text and a nearby
 * "Images illustrate business categories." note, and never copy them into profile metadata or galleries.
 */
import coffeeBeansCup from '@/assets/category-art/coffee-beans-cup.webp.asset.json';
import ruralGreenery from '@/assets/category-art/rural-greenery.webp.asset.json';
import barGlassware from '@/assets/category-art/bar-glassware.webp.asset.json';
import patioTable from '@/assets/category-art/patio-table.webp.asset.json';
import cafeCounter from '@/assets/category-art/cafe-counter.webp.asset.json';
import workbenchTools from '@/assets/category-art/workbench-tools.webp.asset.json';
import deskLamp from '@/assets/category-art/desk-lamp.webp.asset.json';
import meetingRoom from '@/assets/category-art/meeting-room.webp.asset.json';
import streetDusk from '@/assets/category-art/street-dusk.webp.asset.json';
import treeLinedStreet from '@/assets/category-art/tree-lined-street.webp.asset.json';
import autumnStreet from '@/assets/category-art/autumn-street.webp.asset.json';
import rooftopsAerial from '@/assets/category-art/rooftops-aerial.webp.asset.json';
import shopWindow from '@/assets/category-art/shop-window.webp.asset.json';
import shopDisplay from '@/assets/category-art/shop-display.webp.asset.json';
import officeWindows from '@/assets/category-art/office-windows.webp.asset.json';
import brightLobby from '@/assets/category-art/bright-lobby.webp.asset.json';
import treatmentRoom from '@/assets/category-art/treatment-room.webp.asset.json';
import spaStones from '@/assets/category-art/spa-stones.webp.asset.json';
import studioFloor from '@/assets/category-art/studio-floor.webp.asset.json';
import parkSunset from '@/assets/category-art/park-sunset.webp.asset.json';
import stageLights from '@/assets/category-art/stage-lights.webp.asset.json';
import stringLights from '@/assets/category-art/string-lights.webp.asset.json';
import valleyDusk from '@/assets/category-art/valley-dusk.webp.asset.json';
import screensGlow from '@/assets/category-art/screens-glow.webp.asset.json';
import mainStreetEvening from '@/assets/category-art/main-street-evening.webp.asset.json';
import riverSkyline from '@/assets/category-art/river-skyline.webp.asset.json';

export interface CategoryArt {
  key: string;
  src: string;
  /** Whether copy placed over this image's stage should be light (dark stage) or dark (pale stage). */
  tone: 'dark' | 'light';
  /** Stage colour the top of the image is faded into. */
  stage: string;
  /** object-position for tall crops. */
  focus: string;
}

const art = (key: string, src: string, tone: 'dark' | 'light', stage: string, focus = '50% 60%'): CategoryArt => ({ key, src, tone, stage, focus });

export const CATEGORY_ART = {
  coffeeBeansCup: art('coffee-beans-cup', coffeeBeansCup.url, 'dark', '#211c16', '50% 55%'),
  ruralGreenery: art('rural-greenery', ruralGreenery.url, 'light', '#f5f5f7', '50% 50%'),
  barGlassware: art('bar-glassware', barGlassware.url, 'dark', '#0b0907', '62% 70%'),
  patioTable: art('patio-table', patioTable.url, 'dark', '#15100c', '50% 100%'),
  cafeCounter: art('cafe-counter', cafeCounter.url, 'light', '#f5f5f7', '50% 80%'),
  workbenchTools: art('workbench-tools', workbenchTools.url, 'light', '#f5f5f7', '45% 80%'),
  deskLamp: art('desk-lamp', deskLamp.url, 'dark', '#050d14', '60% 60%'),
  meetingRoom: art('meeting-room', meetingRoom.url, 'dark', '#0c0b0a', '40% 80%'),
  streetDusk: art('street-dusk', streetDusk.url, 'dark', '#0d0b10', '60% 70%'),
  treeLinedStreet: art('tree-lined-street', treeLinedStreet.url, 'light', '#f5f5f7', '50% 75%'),
  autumnStreet: art('autumn-street', autumnStreet.url, 'light', '#f5f5f7', '50% 70%'),
  rooftopsAerial: art('rooftops-aerial', rooftopsAerial.url, 'light', '#f5f5f7', '50% 70%'),
  shopWindow: art('shop-window', shopWindow.url, 'dark', '#04101c', '30% 70%'),
  shopDisplay: art('shop-display', shopDisplay.url, 'dark', '#07080c', '35% 50%'),
  officeWindows: art('office-windows', officeWindows.url, 'dark', '#161719', '55% 70%'),
  brightLobby: art('bright-lobby', brightLobby.url, 'light', '#f5f5f7', '55% 75%'),
  treatmentRoom: art('treatment-room', treatmentRoom.url, 'light', '#f5f5f7', '50% 75%'),
  spaStones: art('spa-stones', spaStones.url, 'dark', '#1d1109', '20% 70%'),
  studioFloor: art('studio-floor', studioFloor.url, 'light', '#f5f5f7', '70% 80%'),
  parkSunset: art('park-sunset', parkSunset.url, 'dark', '#120d05', '50% 30%'),
  stageLights: art('stage-lights', stageLights.url, 'dark', '#0a0001', '50% 40%'),
  stringLights: art('string-lights', stringLights.url, 'dark', '#0d1018', '50% 50%'),
  valleyDusk: art('valley-dusk', valleyDusk.url, 'dark', '#031e24', '50% 55%'),
  screensGlow: art('screens-glow', screensGlow.url, 'dark', '#000000', '50% 50%'),
  mainStreetEvening: art('main-street-evening', mainStreetEvening.url, 'dark', '#15152a', '60% 75%'),
  riverSkyline: art('river-skyline', riverSkyline.url, 'dark', '#1c130b', '45% 60%'),
} as const;

const A = CATEGORY_ART;
/** Neutral local details (never a skyline or landmark from another municipality) for records that cannot be classified. */
const NEUTRAL: CategoryArt[] = [A.rooftopsAerial, A.autumnStreet, A.treeLinedStreet, A.mainStreetEvening];

/** First match wins, so specific trades sit above broad words such as "service" or "shop". */
const RULES: [RegExp, CategoryArt[]][] = [
  [/coffee|caf[eé]|roaster|espresso/, [A.coffeeBeansCup]],
  [/juice|smoothie/, [A.cafeCounter]],
  [/tea |bakery|ice cream|dessert|donut|bagel|deli|grocery|produce|food manufacturer|nutrition/, [A.cafeCounter, A.patioTable]],
  [/\bbar\b|\bpub\b|brewery|winery|wine|liquor|beer|beverage|cocktail|distill|tavern/, [A.barGlassware, A.patioTable]],
  [/restaurant|pizza|diner|grill|cater|food|dining|kitchen|sushi|taco|bbq|steak/, [A.patioTable, A.barGlassware, A.cafeCounter]],
  [/farm|orchard|greenhouse/, [A.ruralGreenery]],
  [/garden|landscap|lawn|\btree|nursery|florist|excavat|well drilling/, [A.treeLinedStreet, A.parkSunset]],
  [/\bpet|veterinar|kennel|groom|dog|animal/, [A.parkSunset, A.treeLinedStreet]],
  [/real estate|realt|property management|apartment|housing|home inspector|mortgage|land surveyor|title /, [A.streetDusk, A.autumnStreet, A.rooftopsAerial, A.treeLinedStreet]],
  [/dent|orthodont|medical|health|clinic|doctor|physician|chiropract|therapy|therapist|pharmacy|optomet|hospital|home health|counsel/, [A.brightLobby, A.treatmentRoom]],
  [/salon|barber|beauty|hair|nail|eyelash|\bspa\b|massage|skin|tattoo|cosmet/, [A.treatmentRoom, A.spaStones]],
  [/gym|fitness|trainer|yoga|pilates|martial|dance|\bsport|athlet|wellness/, [A.studioFloor, A.parkSunset, A.spaStones]],
  [/attorney|lawyer|law firm|legal|account|cpa|tax|bookkeep|financ|insurance|bank|credit union|invest|wealth|atm|payroll/, [A.deskLamp, A.meetingRoom, A.officeWindows]],
  [/marketing|advertis|media|photograph|video|graphic|design|software|web|telecom|technology|computer|\bit\b|print|recording|studio/, [A.screensGlow, A.officeWindows, A.meetingRoom]],
  [/event|venue|wedding|entertain|music|theat|\bband|party|museum|gallery|\bart\b|landmark|hotel|travel/, [A.stringLights, A.stageLights]],
  [/auto|car |vehicle|tire|oil change|mechanic|body shop|towing|small engine|charging station|gas station|car wash/, [A.workbenchTools, A.mainStreetEvening, A.streetDusk]],
  [/electric|plumb|hvac|heating|cooling|roof|contractor|construction|builder|remodel|carpent|mason|concrete|paint|handyman|floor|fence|gutter|siding|window|door|cabinet|upholster|repair|install|pool|pest|water soften|building materials|architect|engineer/, [A.workbenchTools, A.rooftopsAerial, A.autumnStreet]],
  [/clean|janitor|laundr|dry clean|maid|home service|storage|mover|moving/, [A.brightLobby, A.autumnStreet, A.rooftopsAerial, A.workbenchTools]],
  [/school|education|preschool|college|university|tutor|learning|library|church|non-?profit|charity|organization|government|municipal|city |town |recruiting|youth/, [A.rooftopsAerial, A.treeLinedStreet, A.autumnStreet]],
  [/truck|freight|logistic|warehouse|wholesal|manufactur|distribut|shipping|mailing|supplier|industrial/, [A.mainStreetEvening, A.officeWindows, A.autumnStreet]],
  [/retail|shop|store|boutique|gift|market|merchand|jewel|cloth|furniture|mattress|bicycle|book/, [A.shopDisplay, A.shopWindow, A.mainStreetEvening]],
  [/consult|professional|agency|office|service|employment|security|corporate/, [A.officeWindows, A.meetingRoom, A.brightLobby]],
];

function stableHash(value: string): number {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) { h ^= value.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** Ordered image options for a record: subcategory decides first, broad category second, never the business name. */
export function categoryArtOptions(category?: string | null, subcategory?: string | null): CategoryArt[] {
  for (const text of [subcategory, category]) {
    const t = ` ${(text || '').toLowerCase()} `;
    if (!t.trim()) continue;
    const hit = RULES.find(([re]) => re.test(t));
    if (hit) return hit[1];
  }
  return NEUTRAL;
}

/** One image for one record, varied by its stable id. */
export function categoryArtFor(row: { id: string; category?: string | null; subcategory?: string | null }): CategoryArt {
  const options = categoryArtOptions(row.category, row.subcategory);
  return options[stableHash(row.id) % options.length];
}

/** Images for a list in order, stepping to an alternative when the same image would sit beside itself. */
export function assignCategoryArt<T extends { id: string; category?: string | null; subcategory?: string | null }>(rows: T[], lookBack = 2): CategoryArt[] {
  const out: CategoryArt[] = [];
  rows.forEach((row, i) => {
    const options = categoryArtOptions(row.category, row.subcategory);
    const start = stableHash(row.id) % options.length;
    const recent = out.slice(Math.max(0, i - lookBack)).map(a => a.key);
    let pick = options[start];
    for (let n = 0; n < options.length; n++) {
      const candidate = options[(start + n) % options.length];
      if (!recent.includes(candidate.key)) { pick = candidate; break; }
    }
    out.push(pick);
  });
  return out;
}

/** Neutral fallback used when an image fails to load. */
export const CATEGORY_ART_FALLBACK = A.rooftopsAerial;
