import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import BizShell, { PageIntro } from "@/components/biz/BizShell";

/**
 * Company profiles are free. New paid directory offers were withdrawn (Dec 31, 2026 handoff); this address stays
 * for existing links and for owners with an earlier arrangement, whose entitlements and billing are unchanged.
 */
const Pricing = () => (
  <BizShell>
    <Helmet>
      <title>Free Company Profiles | Capital District Nest</title>
      <meta name="description" content="Company profiles on Capital District Nest are free across the Capital Region. Find your business, claim your free profile, or add a missing one. Existing owner accounts keep their access." />
      <link rel="canonical" href="https://www.capitaldistrictnest.com/pricing" />
    </Helmet>
    <PageIntro art={null} eyebrow="Capital Region" title="Company profiles are free." lede="Find your business, claim your free profile, or add a missing one. There is nothing to buy." />
    <section className="bz-section" style={{ paddingTop: 8 }}>
      <div className="bz-wrap" style={{ maxWidth: 720 }}>
        <div className="bz-panel">
          <h2>What a free profile includes</h2>
          <ul className="bz-plain-list">
            <li>Your name, address, phone and website as you confirm them</li>
            <li>Your own page in the Capital District directory and your town’s company list</li>
            <li>Corrections after we confirm your connection to the business</li>
          </ul>
          <div className="bz-actions" style={{ marginTop: 24 }}>
            <Link to="/claim-business" className="bz-pill">Claim your free profile</Link>
            <Link to="/local" className="bz-link">Search all Capital District</Link>
          </div>
        </div>
        <div className="bz-panel" style={{ marginTop: 20 }}>
          <h2>Already have an owner account?</h2>
          <p style={{ marginTop: 12 }}>Existing accounts and arrangements continue unchanged. Sign in to manage your profile.</p>
          <div className="bz-actions" style={{ marginTop: 20 }}>
            <Link to="/partner-auth" className="bz-link">Owner sign in</Link>
          </div>
        </div>
      </div>
    </section>
  </BizShell>
);

export default Pricing;
