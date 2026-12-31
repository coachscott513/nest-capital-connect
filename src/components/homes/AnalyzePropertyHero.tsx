import { Link } from "react-router-dom";
import { ArrowRight, Calculator, TrendingUp, DollarSign, PieChart } from "lucide-react";

interface AnalyzePropertyHeroProps {
  /** Optional town name for town-specific copy. */
  townName?: string;
  /** Route for the "Browse Investment Listings" secondary CTA. */
  browseHref?: string;
}

/**
 * AnalyzePropertyHero — neutral, platform-level investor tool card.
 * Scoped pale public surface with a contrast-safe dark mode. No agent branding.
 */
const AnalyzePropertyHero = ({
  townName,
  browseHref = "/homes?type=investment",
}: AnalyzePropertyHeroProps) => {
  const headline = townName
    ? `Analyze a ${townName} Property Investment`
    : "Analyze Your Property Investment";

  const subheadline = townName
    ? `Run quick numbers on ${townName} rentals, multi-units, mixed-use properties, and investment opportunities.`
    : "Run quick numbers on rentals, multi-units, mixed-use properties, and investment opportunities across the Capital District.";

  const chips = [
    { icon: DollarSign, label: "Cash Flow" },
    { icon: PieChart, label: "Cap Rate" },
    { icon: TrendingUp, label: "ROI" },
    { icon: Calculator, label: "Rent Estimate" },
  ];

  return (
    <section className="analyze-property px-[5%] py-14">
      <div className="max-w-6xl mx-auto">
        <div
          className="analyze-property-panel relative overflow-hidden p-8 md:p-12"
        >
          <div className="relative grid md:grid-cols-[1.4fr_1fr] gap-8 items-center">
            <div>
              <div className="analyze-property-accent eyebrow-apple mb-3">
                INVESTMENT TOOL
              </div>
              <h2 className="text-3xl md:text-4xl font-semibold tracking-tight mb-3">
                {headline}
              </h2>
              <p className="analyze-property-muted mb-3 max-w-xl">{subheadline}</p>
              <p className="analyze-property-muted text-sm mb-6 max-w-xl">
                Estimate cash flow, rent, expenses, financing, and potential
                returns before you move forward.
              </p>

              <div className="flex flex-wrap gap-3">
                <Link
                  to="/investment-analyzer"
                  className="btn-primary-apple inline-flex items-center gap-2"
                >
                  Analyze a Property <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to={browseHref}
                  className="btn-secondary-apple inline-flex items-center gap-2"
                >
                  Browse Investment Listings
                </Link>
              </div>

              <div className="analyze-property-muted text-xs mt-4">
                Built for local buyers, investors, landlords, and real estate
                professionals.
              </div>
            </div>

            {/* Stat chips panel */}
            <div className="grid grid-cols-2 gap-3">
              {chips.map(({ icon: Icon, label }) => (
                <div
                  key={label}
                  className="analyze-property-chip p-4"
                >
                  <Icon className="analyze-property-accent w-5 h-5 mb-2" />
                  <div className="text-sm font-semibold">{label}</div>
                  <div className="analyze-property-muted text-xs mt-0.5">
                    Instant estimate
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default AnalyzePropertyHero;
