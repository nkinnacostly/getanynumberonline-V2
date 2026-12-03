import { ArrowRight } from "./icons";

/**
 * Three-step onboarding strip on the light surface. Numbers stay in DM Mono;
 * steps are separated by hairline dividers that collapse to a stacked list
 * on mobile.
 *
 * The landing page uses the default steps. Country pages pass their own
 * (they name the country and its dialling code) and a narrower container.
 */

export interface HowItWorksStep {
  num: string;
  label: string;
  desc: string;
}

const STEPS: HowItWorksStep[] = [
  {
    num: "01",
    label: "Choose service + country",
    desc: "Pick from 1,300+ services across 150+ countries.",
  },
  {
    num: "02",
    label: "Get your number",
    desc: "A real SIM-based number assigned in under 3 seconds.",
  },
  {
    num: "03",
    label: "Receive your code",
    desc: "The OTP appears live in your dashboard. Copy and done.",
  },
];

export default function HowItWorks({
  steps = STEPS,
  heading,
  className = "max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-24",
}: {
  steps?: HowItWorksStep[];
  /** Visible h2 above the strip. Without one the section is labelled for screen readers only. */
  heading?: string;
  className?: string;
}) {
  return (
    <section aria-label={heading ? undefined : "How it works"} className={className}>
      {heading && (
        <h2 className="font-sans text-2xl font-bold mb-6">{heading}</h2>
      )}
      <div className="grid md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-line border-t border-b border-line">
        {steps.map((step) => (
          <div
            key={step.num}
            className="flex items-start gap-4 px-0 md:px-8 first:md:pl-0 last:md:pr-0 py-8"
          >
            <span className="font-mono text-xs text-accent border border-accent/25 rounded-full w-10 h-10 shrink-0 flex items-center justify-center">
              {step.num}
            </span>
            <div>
              <h3 className="font-sans text-base font-bold text-foreground mb-1">
                {step.label}
              </h3>
              <p className="text-sm text-muted leading-relaxed">
                {step.desc}
              </p>
            </div>
            <ArrowRight className="w-5 h-5 text-line-strong ml-auto hidden md:block shrink-0 self-center" />
          </div>
        ))}
      </div>
    </section>
  );
}
