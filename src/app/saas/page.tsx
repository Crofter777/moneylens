import Link from "next/link";
import Image from "next/image";

export const metadata = {
  title: "Moneylens – Smart Finance SaaS",
  description:
    "Moneylens partners with banks to issue Bronze, Silver, and Gold cards connected to a powerful financial dashboard with AI credit insights and premium learning.",
};

export default function SaasPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 -z-10 opacity-30 blur-3xl [mask-image:radial-gradient(closest-side,white,transparent)]" />
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-16 md:py-24">
          <div className="text-center space-y-6">
            <span className="inline-flex items-center rounded-full bg-secondary/60 px-3 py-1 text-xs font-medium text-foreground/80 ring-1 ring-border">
              Introducing Moneylens SaaS
            </span>
            <div className="flex justify-center">
              <Image
                src="/image.png"
                alt="Moneylens logo"
                width={72}
                height={72}
                className="h-12 w-12 rounded-md object-contain ring-1 ring-border/50"
                priority
              />
            </div>
            <h1 className="text-4xl md:text-6xl font-bold tracking-tight">
              The smartest way to manage your money
            </h1>
            <p className="mx-auto max-w-2xl text-base md:text-lg text-muted-foreground">
              We collaborate with banks to issue debit and credit cards that sync every
              transaction into your Moneylens dashboard—automatically. Get real-time
              insights, AI-powered credit intelligence, and premium learning to level up
              your finances.
            </p>
            <div className="flex items-center justify-center gap-3">
              <Link
                href="#pricing"
                className="inline-flex items-center rounded-2xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground shadow-sm transition hover:opacity-95 focus:outline-none focus:ring-2 focus:ring-ring"
              >
                Get started
              </Link>
              <Link
                href="#features"
                className="inline-flex items-center rounded-2xl bg-secondary px-5 py-3 text-sm font-semibold text-foreground/90 ring-1 ring-border hover:bg-secondary/80"
              >
                Explore features
              </Link>
            </div>
          </div>

          {/* Card tiers */}
          <div className="mt-14 grid gap-4 sm:grid-cols-3">
            {[
              { name: "Bronze", desc: "Essential spending + dashboard access", hue: "from-rose-400 to-pink-500" },
              { name: "Silver", desc: "More perks, smarter insights", hue: "from-violet-400 to-purple-500" },
              { name: "Gold", desc: "Premium rewards + advanced analytics", hue: "from-amber-400 to-orange-500" },
            ].map((t) => (
              <div
                key={t.name}
                className="relative rounded-2xl p-[1px] bg-gradient-to-br from-border/30 to-border/0"
              >
                <div className="glass-card rounded-2xl p-6 h-full">
                  <div className={`h-10 w-10 rounded-full bg-gradient-to-br ${t.hue} opacity-90`} />
                  <h3 className="mt-4 text-lg font-semibold">{t.name} Card</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{t.desc}</p>
                  <ul className="mt-4 space-y-2 text-sm text-foreground/90">
                    <li>• Instant sync to dashboard</li>
                    <li>• Smart categorization & budgets</li>
                    <li>• Cashback tracking & insights</li>
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Why Moneylens */}
      <section id="features" className="mx-auto max-w-6xl px-4 sm:px-6 py-16 md:py-24">
        <div className="grid gap-10 lg:grid-cols-2">
          <div className="space-y-4">
            <h2 className="text-3xl md:text-4xl font-bold">Built around your real-life money</h2>
            <p className="text-muted-foreground">
              Every card swipe, transfer, and deposit flows straight into your dashboard. See cash flow,
              net worth, and spending trends in one place—with delightful, legible visuals.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              {[
                {
                  title: "Auto transaction sync",
                  desc: "Secure bank collaboration pipes data to Moneylens in real time.",
                },
                {
                  title: "AI credit score insights",
                  desc: "Understand what drives your score and simulate improvements.",
                },
                {
                  title: "Smart budgets & goals",
                  desc: "Create envelopes, track progress, and get gentle nudges.",
                },
                {
                  title: "Cashback & subscriptions",
                  desc: "Never miss renewals. Optimize recurring spend and rewards.",
                },
              ].map((f) => (
                <div key={f.title} className="glass-card rounded-xl p-5">
                  <h3 className="font-semibold">{f.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{f.desc}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <div className="glass-card neon-shadow rounded-2xl p-6">
              <h3 className="text-xl font-semibold">Premium learning that pays off</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Tap into premium short-form videos, deep-dive courses, and expert playbooks. Learn how to
                invest, manage credit, crush debt, and build resilient money systems.
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {[
                  "Bite-size video lessons",
                  "Full courses & certifications",
                  "Community Q&A & AMAs",
                  "Actionable templates",
                ].map((item) => (
                  <div key={item} className="rounded-lg border border-border/60 p-3 text-sm">
                    {item}
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl bg-gradient-to-br from-[hsl(var(--accent)/0.25)] to-[hsl(var(--primary)/0.25)] p-[1px]">
              <div className="rounded-2xl bg-background/60 p-6">
                <h3 className="text-xl font-semibold">AI that advocates for you</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Our AI guides you toward a healthier profile. Share your Moneylens score with banks—
                  even if you lack a formal statement—to unlock fairer credit opportunities.
                </p>
                <ul className="mt-3 space-y-2 text-sm">
                  <li>• Personalized score breakdowns</li>
                  <li>• Risk alerts and gentle coaching</li>
                  <li>• Bank-ready summaries when you need financing</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Dashboard Highlights */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 py-16">
        <div className="grid gap-6 sm:grid-cols-3">
          {[
            {
              title: "Overview",
              desc: "Unified snapshot of cash, cards, goals, and investments.",
            },
            {
              title: "Spending insights",
              desc: "Category trends, merchant views, and anomaly alerts.",
            },
            { title: "Goals", desc: "Savings targets with celebratory progress visuals." },
            { title: "Budgets", desc: "Adaptive budgets with rollover and guardrails." },
            { title: "Investments", desc: "Holdings, performance, and allocation clarity." },
            { title: "Reports", desc: "Export-ready summaries for tax and applications." },
          ].map((c) => (
            <div key={c.title} className="glass-card rounded-xl p-5">
              <h3 className="font-semibold">{c.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{c.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Social Proof */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 py-16" aria-labelledby="reviews-heading">
        <div className="text-center mb-10">
          <h2 id="reviews-heading" className="text-3xl md:text-4xl font-bold">
            Loved by early users
          </h2>
          <p className="mt-2 text-muted-foreground">
            Real stories from people taking control of their finances with Moneylens.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            {
              name: "Amina R.",
              quote:
                "The auto-sync is magical. I finally see the full picture without spreadsheets.",
            },
            {
              name: "David P.",
              quote:
                "The AI score tips boosted my profile in weeks. My bank pre-approved a better rate.",
            },
            {
              name: "Sofia K.",
              quote: "Short videos are actually useful—quick wins I can apply the same day.",
            },
          ].map((r) => (
            <figure key={r.name} className="glass-card rounded-xl p-6">
              <blockquote className="text-sm leading-relaxed">“{r.quote}”</blockquote>
              <figcaption className="mt-3 text-xs text-muted-foreground">— {r.name}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      {/* Pricing / CTA */}
      <section id="pricing" className="mx-auto max-w-6xl px-4 sm:px-6 py-16 md:py-24">
        <div className="grid gap-6 md:grid-cols-3">
          {[
            {
              tier: "Bronze",
              price: "Free",
              perks: [
                "Dashboard access",
                "Auto transaction sync",
                "Smart categories",
              ],
              cta: "Start for free",
            },
            {
              tier: "Silver",
              price: "$9/mo",
              perks: [
                "Everything in Bronze",
                "Budgets & goals",
                "Cashback optimization",
              ],
              cta: "Upgrade to Silver",
            },
            {
              tier: "Gold",
              price: "$19/mo",
              perks: [
                "Everything in Silver",
                "AI credit insights",
                "Premium courses & videos",
              ],
              cta: "Go Gold",
              featured: true,
            },
          ].map((p) => (
            <div
              key={p.tier}
              className={`relative rounded-2xl p-[1px] ${
                p.featured
                  ? "bg-gradient-to-br from-[hsl(var(--accent))] to-[hsl(var(--primary))]"
                  : "bg-border/40"
              }`}
            >
              <div className="rounded-2xl bg-background">
                <div className="p-6">
                  <div className="flex items-baseline justify-between">
                    <h3 className="text-xl font-semibold">{p.tier}</h3>
                    <span className="text-sm text-muted-foreground">{p.price}</span>
                  </div>
                  <ul className="mt-4 space-y-2 text-sm">
                    {p.perks.map((perk) => (
                      <li key={perk}>• {perk}</li>
                    ))}
                  </ul>
                  <div className="mt-6">
                    <Link
                      href="/signup"
                      className={`inline-flex w-full items-center justify-center rounded-2xl px-4 py-2 text-sm font-semibold transition focus:outline-none focus:ring-2 focus:ring-ring ${
                        p.featured
                          ? "bg-primary text-primary-foreground hover:opacity-95"
                          : "bg-secondary text-foreground/90 ring-1 ring-border hover:bg-secondary/80"
                      }`}
                    >
                      {p.cta}
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <p className="mt-6 text-center text-xs text-muted-foreground">
          Cards issued by partnered banks. Eligibility and rewards subject to issuer terms.
        </p>
      </section>

      {/* Footer */}
      <footer className="border-t border-border/60">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-10 flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-sm">© {new Date().getFullYear()} Moneylens</p>
          <nav className="flex gap-5 text-sm text-muted-foreground">
            <Link href="#features" className="hover:text-foreground/90">Features</Link>
            <Link href="#pricing" className="hover:text-foreground/90">Pricing</Link>
            <Link href="/privacy" className="hover:text-foreground/90">Privacy</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
