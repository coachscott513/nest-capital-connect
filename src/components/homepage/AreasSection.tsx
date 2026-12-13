import { Link } from 'react-router-dom';
import catskillsLarge from '@/assets/home/catskills-north-south-lake-1280.webp.asset.json';
import catskillsSmall from '@/assets/home/catskills-north-south-lake-768.webp.asset.json';
import albanyLarge from '@/assets/home/albany-skyline-1200.webp.asset.json';
import albanySmall from '@/assets/home/albany-skyline-640.webp.asset.json';
import saratogaLarge from '@/assets/home/saratoga-congress-park-1200.webp.asset.json';
import saratogaSmall from '@/assets/home/saratoga-congress-park-640.webp.asset.json';

/** Each Catskills link opens that town's own guide; there is no region-wide link. */
const CATSKILLS = [
  { name: 'Hunter', slug: 'hunter' },
  { name: 'Windham', slug: 'windham' },
  { name: 'Catskill', slug: 'catskill' },
];

const PHOTO_AREAS = [
  {
    name: 'Albany', county: 'Albany County', slug: 'albany',
    small: albanySmall.url, large: albanyLarge.url,
    alt: 'Downtown Albany skyline with the Corning Tower rising above spring trees',
  },
  {
    name: 'Saratoga Springs', county: 'Saratoga County', slug: 'saratoga-springs',
    small: saratogaSmall.url, large: saratogaLarge.url,
    alt: 'Stone pavilion and fountain in Congress Park, Saratoga Springs',
  },
];

const COUNTY_GROUPS = [
  { county: 'Albany County', towns: [
    { name: 'Colonie', slug: 'colonie' },
    { name: 'Delmar / Bethlehem', slug: 'delmar' },
    { name: 'Guilderland', slug: 'guilderland' },
    { name: 'Latham', slug: 'latham' },
  ] },
  { county: 'Saratoga County', towns: [{ name: 'Clifton Park', slug: 'clifton-park' }] },
  { county: 'Schenectady County', towns: [
    { name: 'Schenectady', slug: 'schenectady' },
    { name: 'Niskayuna', slug: 'niskayuna' },
  ] },
  { county: 'Rensselaer County', towns: [
    { name: 'Troy', slug: 'troy' },
    { name: 'East Greenbush', slug: 'east-greenbush' },
  ] },
  { county: 'Schoharie County', towns: [{ name: 'Schoharie & Rural Land', slug: 'schoharie' }] },
];

const BY_SA_3 = 'https://creativecommons.org/licenses/by-sa/3.0/';
const BY_SA_4 = 'https://creativecommons.org/licenses/by-sa/4.0/';

const PHOTO_CREDITS = [
  {
    title: 'North–South Lake', creator: 'Mwanner at English Wikipedia',
    source: 'https://commons.wikimedia.org/wiki/File:North-South_Lake.jpg',
    license: 'CC BY-SA 3.0', licenseUrl: BY_SA_3,
    changes: 'Resized, and cropped to fit the layout.',
  },
  {
    title: 'Albany skyline panorama', creator: 'UpstateNYer (Matt H. Wade)',
    source: 'https://commons.wikimedia.org/wiki/File:AlbanyNYPano.jpg',
    license: 'CC BY-SA 3.0', licenseUrl: BY_SA_3,
    changes: 'Cropped and resized.',
  },
  {
    title: 'Congress Park, Saratoga Springs, New York', creator: 'Tyler A. McNeil',
    source: 'https://commons.wikimedia.org/wiki/File:Congress_Park,_Saratoga_Springs,_New_York.jpg',
    license: 'CC BY-SA 4.0', licenseUrl: BY_SA_4,
    changes: 'Cropped and resized.',
  },
];

const Arrow = () => <span className="hp-area-arrow" aria-hidden>→</span>;

const AreasSection = () => (
  <section id="towns" className="hp-section" tabIndex={-1} aria-labelledby="towns-heading">
    <div className="hp-wrap">
      <h2 id="towns-heading">Areas We Cover</h2>
      <p className="hp-section-lede">Town guides from the Capital Region to the Catskills, with schools, neighborhoods and what homes actually cost to carry.</p>

      <article className="hp-cats" aria-labelledby="catskills-heading">
        <img
          className="hp-cats-photo"
          src={catskillsLarge.url}
          srcSet={`${catskillsSmall.url} 768w, ${catskillsLarge.url} 1280w`}
          sizes="(max-width: 1168px) calc(100vw - 48px), 1072px"
          width={1280}
          height={817}
          loading="lazy"
          decoding="async"
          alt="North–South Lake in the Catskills, with forested ridges under a clouded sky"
        />
        <div className="hp-cats-panel">
          <div>
            <h3 id="catskills-heading">The Catskills</h3>
            <p>Greene County mountain towns about an hour south of Albany: two ski mountains, state-forest trailheads and a Hudson River village.</p>
          </div>
          <nav aria-label="Catskills town guides">
            <ul>
              {CATSKILLS.map(town => (
                <li key={town.slug}>
                  <Link to={`/living-in/${town.slug}`}>{town.name}<Arrow /></Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </article>

      <ul className="hp-area-photos">
        {PHOTO_AREAS.map(area => (
          <li key={area.slug}>
            <Link to={`/living-in/${area.slug}`}>
              <span className="hp-area-frame">
                <img
                  src={area.large}
                  srcSet={`${area.small} 640w, ${area.large} 1200w`}
                  sizes="(max-width: 640px) calc(100vw - 48px), 524px"
                  width={1200}
                  height={750}
                  loading="lazy"
                  decoding="async"
                  alt={area.alt}
                />
              </span>
              <span className="hp-area-caption">
                <span>
                  <span className="hp-area-name">{area.name}</span>
                  <span className="hp-area-county">{area.county}</span>
                </span>
                <Arrow />
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <div className="hp-area-groups">
        {COUNTY_GROUPS.map(group => {
          const id = `towns-${group.county.toLowerCase().replace(/\s+/g, '-')}`;
          return (
            <div className="hp-area-group" key={group.county}>
              <h3 id={id}>{group.county}</h3>
              <ul aria-labelledby={id}>
                {group.towns.map(town => (
                  <li key={town.slug}>
                    <Link to={`/living-in/${town.slug}`}><span>{town.name}</span><Arrow /></Link>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      <details className="hp-credits">
        <summary>Photo credits</summary>
        <ul>
          {PHOTO_CREDITS.map(photo => (
            <li key={photo.source}>
              <a href={photo.source} target="_blank" rel="noopener noreferrer">{photo.title}</a> by {photo.creator}, licensed{' '}
              <a href={photo.licenseUrl} target="_blank" rel="noopener noreferrer">{photo.license}</a>. {photo.changes}
            </li>
          ))}
        </ul>
        <p>These adapted versions are shared under the same licenses as their originals.</p>
      </details>
    </div>
  </section>
);

export default AreasSection;
