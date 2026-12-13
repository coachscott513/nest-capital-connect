import { Link } from 'react-router-dom';
import catskillsLarge from '@/assets/home/catskills-north-south-lake-1280.webp.asset.json';
import catskillsSmall from '@/assets/home/catskills-north-south-lake-768.webp.asset.json';
import albanyLarge from '@/assets/home/albany-skyline-1200.webp.asset.json';
import albanySmall from '@/assets/home/albany-skyline-640.webp.asset.json';
import schenectadyLarge from '@/assets/home/schenectady-state-street-1200.webp.asset.json';
import schenectadySmall from '@/assets/home/schenectady-state-street-640.webp.asset.json';
import troyLarge from '@/assets/home/troy-river-street-1200.webp.asset.json';
import troySmall from '@/assets/home/troy-river-street-640.webp.asset.json';
import saratogaLarge from '@/assets/home/saratoga-congress-park-1200.webp.asset.json';
import saratogaSmall from '@/assets/home/saratoga-congress-park-640.webp.asset.json';
import '@/styles/home-areas.css';

/**
 * Every link here must open a guide with its own content: a hand-written town guide
 * (`src/data/livingInTowns.ts`) or a named neighborhood guide (`src/data/neighborhoods.ts`,
 * served at /living-in/<town>/<neighborhood>). Town slugs that only render the general
 * template are left out, except the Catskills and Schoharie guides the owner approved.
 * Communities without a guide appear only under "Municipal resources", as external links
 * to their official government sites, never as guide rows.
 */
const guide = (slug: string) => `/living-in/${slug}`;

const CITIES = [
  { name: 'Albany', county: 'Albany County', slug: 'albany', small: albanySmall.url, large: albanyLarge.url, position: '12% 50%', alt: 'Downtown Albany skyline with the Corning Tower rising above spring trees' },
  { name: 'Schenectady', county: 'Schenectady County', slug: 'schenectady', small: schenectadySmall.url, large: schenectadyLarge.url, position: '55% 50%', alt: 'State Street in downtown Schenectady, looking toward the railroad bridge' },
  { name: 'Troy', county: 'Rensselaer County', slug: 'troy', small: troySmall.url, large: troyLarge.url, position: '40% 50%', alt: 'Brick storefronts along River Street in downtown Troy' },
  { name: 'Saratoga Springs', county: 'Saratoga County', slug: 'saratoga-springs', small: saratogaSmall.url, large: saratogaLarge.url, position: '30% 50%', alt: 'Stone pavilion and fountain in Congress Park, Saratoga Springs' },
];

/** Each Catskills link opens that town's own guide; there is no region-wide link. */
const CATSKILLS = [
  { name: 'Hunter', to: guide('hunter') },
  { name: 'Windham', to: guide('windham') },
  { name: 'Catskill', to: guide('catskill') },
];

interface GuideGroup { label: string; more?: boolean; links: { name: string; to: string }[] }
interface MunicipalResource { name: string; href: string }
interface CountyModule { county: string; groups: GuideGroup[]; resources?: MunicipalResource[] }

const COUNTIES: CountyModule[] = [
  {
    county: 'Albany County',
    groups: [
      { label: 'Cities, towns & hamlets', links: [
        { name: 'Colonie', to: guide('colonie') },
        { name: 'Delmar / Bethlehem', to: guide('delmar') },
        { name: 'Guilderland', to: guide('guilderland') },
        { name: 'Latham', to: guide('latham') },
        { name: 'Cohoes', to: guide('cohoes') },
        { name: 'Watervliet', to: guide('watervliet') },
        { name: 'Glenmont', to: guide('glenmont') },
        { name: 'Slingerlands', to: guide('slingerlands') },
        { name: 'Loudonville', to: guide('colonie/loudonville') },
      ] },
      { label: 'Albany city neighborhoods', links: [
        { name: 'Center Square', to: guide('albany/center-square') },
        { name: 'Lark Street', to: guide('albany/lark-street') },
        { name: 'Pine Hills', to: guide('albany/pine-hills') },
        { name: 'Downtown Albany', to: guide('albany/downtown-albany') },
        { name: 'Warehouse District', to: guide('albany/warehouse-district') },
        { name: 'New Scotland Avenue', to: guide('albany/new-scotland-avenue') },
      ] },
      { label: 'More in Colonie, Delmar & Guilderland', more: true, links: [
        { name: 'Wolf Road', to: guide('colonie/wolf-road') },
        { name: 'Latham Circle', to: guide('colonie/latham-circle') },
        { name: 'Central Avenue', to: guide('colonie/central-avenue') },
        { name: 'Four Corners Delmar', to: guide('delmar/four-corners-delmar') },
        { name: 'Delaware Avenue', to: guide('delmar/delaware-avenue') },
        { name: 'Stuyvesant Plaza', to: guide('guilderland/stuyvesant-plaza') },
      ] },
    ],
  },
  {
    county: 'Schenectady County',
    groups: [
      { label: 'Towns', links: [{ name: 'Niskayuna', to: guide('niskayuna') }] },
      { label: 'Schenectady city districts', links: [
        { name: 'Stockade District', to: guide('schenectady/stockade-district') },
        { name: 'Downtown Schenectady', to: guide('schenectady/downtown-schenectady') },
        { name: 'Jay Street', to: guide('schenectady/jay-street') },
        { name: 'Mohawk Harbor', to: guide('schenectady/mohawk-harbor') },
      ] },
      { label: 'More in Niskayuna', more: true, links: [
        { name: 'Upper Union Street', to: guide('niskayuna/upper-union-street') },
        { name: 'Niskayuna Town Center', to: guide('niskayuna/town-center') },
        { name: 'Balltown Road Corridor', to: guide('niskayuna/balltown-road') },
      ] },
    ],
    /* Official government pages, not guides: these communities have no guide of their own here. */
    resources: [
      { name: 'Rotterdam', href: 'https://www.schenectadycountyny.gov/municipalities/rotterdam' },
      { name: 'Glenville', href: 'https://www.schenectadycountyny.gov/municipalities/glenville' },
      { name: 'Scotia', href: 'https://www.schenectadycountyny.gov/municipalities/scotia' },
    ],
  },
  {
    county: 'Rensselaer County',
    groups: [
      { label: 'Towns', links: [{ name: 'East Greenbush', to: guide('east-greenbush') }] },
      { label: 'Troy neighborhoods', links: [
        { name: 'Downtown Troy', to: guide('troy/downtown-troy') },
        { name: 'River Street', to: guide('troy/river-street') },
        { name: 'Monument Square', to: guide('troy/monument-square') },
        { name: 'Hoosick Street Corridor', to: guide('troy/hoosick-street') },
      ] },
    ],
    resources: [
      { name: 'City of Rensselaer', href: 'https://www.rensselaerny.gov/' },
      { name: 'Brunswick', href: 'https://brunswickny.gov/' },
      { name: 'North Greenbush', href: 'https://www.northgreenbush.gov/' },
    ],
  },
  {
    county: 'Saratoga County',
    groups: [
      { label: 'Towns', links: [{ name: 'Clifton Park', to: guide('clifton-park') }] },
      { label: 'Saratoga Springs areas', links: [
        { name: 'Broadway', to: guide('saratoga-springs/broadway-saratoga') },
        { name: 'Congress Park Area', to: guide('saratoga-springs/congress-park') },
        { name: 'Saratoga Race Course Area', to: guide('saratoga-springs/race-course-area') },
        { name: 'Beekman Street Arts District', to: guide('saratoga-springs/beekman-street-arts') },
      ] },
      { label: 'More in Clifton Park', more: true, links: [
        { name: 'Clifton Park Center', to: guide('clifton-park/clifton-park-center') },
        { name: 'Route 146 Corridor', to: guide('clifton-park/route-146') },
        { name: 'Exit 9 Area', to: guide('clifton-park/exit-9') },
      ] },
    ],
  },
  {
    county: 'Schoharie County',
    groups: [{ label: 'Towns', links: [{ name: 'Schoharie & Rural Land', to: guide('schoharie') }] }],
  },
  {
    county: 'Greene County · The Catskills',
    groups: [{ label: 'Towns', links: CATSKILLS }],
  },
];

/** Desktop columns, in reading order: Albany | Schenectady, Rensselaer | Saratoga, Schoharie, Greene. */
const COUNTY_COLUMNS = [COUNTIES.slice(0, 1), COUNTIES.slice(1, 3), COUNTIES.slice(3)];

const BY_SA_3 = 'https://creativecommons.org/licenses/by-sa/3.0/';
const BY_SA_4 = 'https://creativecommons.org/licenses/by-sa/4.0/';

const PHOTO_CREDITS = [
  { title: 'Albany skyline panorama', creator: 'UpstateNYer (Matt H. Wade)', source: 'https://commons.wikimedia.org/wiki/File:AlbanyNYPano.jpg', license: 'CC BY-SA 3.0', licenseUrl: BY_SA_3 },
  { title: 'Downtown State Street in Schenectady, New York', creator: 'Tyler A. McNeil', source: 'https://commons.wikimedia.org/wiki/File:Downtown_State_Street_in_Schenectady,_New_York.jpg', license: 'CC BY-SA 4.0', licenseUrl: BY_SA_4 },
  { title: 'River Street, Troy, NY', creator: 'Daniel Case', source: 'https://commons.wikimedia.org/wiki/File:River_Street,_Troy,_NY.jpg', license: 'CC BY-SA 3.0', licenseUrl: BY_SA_3 },
  { title: 'Congress Park, Saratoga Springs, New York', creator: 'Tyler A. McNeil', source: 'https://commons.wikimedia.org/wiki/File:Congress_Park,_Saratoga_Springs,_New_York.jpg', license: 'CC BY-SA 4.0', licenseUrl: BY_SA_4 },
  { title: 'North–South Lake', creator: 'Mwanner at English Wikipedia', source: 'https://commons.wikimedia.org/wiki/File:North-South_Lake.jpg', license: 'CC BY-SA 3.0', licenseUrl: BY_SA_3 },
];

const Arrow = () => <span className="ar-arrow" aria-hidden>→</span>;

const GuideLinks = ({ links }: { links: GuideGroup['links'] }) => (
  <ul className="ar-links">
    {links.map(link => (
      <li key={link.to}><Link to={link.to}>{link.name}</Link></li>
    ))}
  </ul>
);

const AreasSection = () => (
  <section id="towns" className="hp-section" tabIndex={-1} aria-labelledby="towns-heading">
    <div className="hp-wrap ar-head">
      <h2 id="towns-heading">Areas We Cover</h2>
      <p className="hp-section-lede">City, town and neighborhood guides from the Capital Region to the Catskills.</p>
    </div>

    <div className="ar-wide">
      <ul className="ar-cities">
        {CITIES.map(city => (
          <li key={city.slug}>
            <Link to={guide(city.slug)} className="ar-city">
              <img
                src={city.large}
                srcSet={`${city.small} 640w, ${city.large} 1200w`}
                sizes="(min-width: 1100px) 40vw, (min-width: 600px) 50vw, 80vw"
                width={1200}
                height={750}
                loading="lazy"
                decoding="async"
                style={{ objectPosition: city.position }}
                alt={city.alt}
              />
              <span className="ar-city-label">
                <span className="ar-city-name">{city.name}</span>
                <span className="ar-city-county">{city.county}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <article className="ar-cats" aria-labelledby="catskills-heading">
        <div className="ar-cats-photo">
          <img
            src={catskillsLarge.url}
            srcSet={`${catskillsSmall.url} 768w, ${catskillsLarge.url} 1280w`}
            sizes="(min-width: 900px) 58vw, 100vw"
            width={1280}
            height={817}
            loading="lazy"
            decoding="async"
            alt="North–South Lake in the Catskills, with forested ridges under a clouded sky"
          />
        </div>
        <div className="ar-cats-panel">
          <h3 id="catskills-heading">The Catskills</h3>
          <p>Explore Tannersville’s Main Street, the slopes around Hunter and Windham, and Catskill’s Hudson River waterfront.</p>
          <nav aria-label="Catskills town guides">
            <ul>
              {CATSKILLS.map(town => (
                <li key={town.to}><Link to={town.to}>{town.name}<Arrow /></Link></li>
              ))}
            </ul>
          </nav>
        </div>
      </article>

      <div className="ar-counties">
        {COUNTY_COLUMNS.map((column, index) => (
          <div className="ar-county-col" key={index}>
            {column.map(module => (
              <section className="ar-county" key={module.county} aria-label={`${module.county} guides`}>
                <h3>{module.county}</h3>
                {module.groups.map(group => group.more ? (
                  <details key={group.label}>
                    <summary>{group.label}</summary>
                    <GuideLinks links={group.links} />
                  </details>
                ) : (
                  <div className="ar-group" key={group.label}>
                    <h4>{group.label}</h4>
                    <GuideLinks links={group.links} />
                  </div>
                ))}
                {module.resources && (
                  <div className="ar-group ar-muni">
                    <h4>Municipal resources</h4>
                    <p>Local offices for property assessments, permits and zoning.</p>
                    <ul className="ar-links">
                      {module.resources.map(resource => (
                        <li key={resource.href}>
                          <a href={resource.href} target="_blank" rel="noopener noreferrer">
                            <span>{resource.name}<span className="sr-only"> municipal resource, official government website (opens in a new tab)</span></span>
                            <span className="ar-ext" aria-hidden>↗</span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            ))}
          </div>
        ))}
      </div>

      <details className="ar-credits">
        <summary>Photo credits</summary>
        <ul>
          {PHOTO_CREDITS.map(photo => (
            <li key={photo.source}>
              <a href={photo.source} target="_blank" rel="noopener noreferrer">{photo.title}</a> by {photo.creator}, licensed{' '}
              <a href={photo.licenseUrl} target="_blank" rel="noopener noreferrer">{photo.license}</a>. Cropped and resized.
            </li>
          ))}
        </ul>
        <p>These adapted versions are shared under the same licenses as their originals.</p>
      </details>
    </div>
  </section>
);

export default AreasSection;
