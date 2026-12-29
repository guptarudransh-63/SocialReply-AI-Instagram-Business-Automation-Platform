import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Bot,
  Check,
  Inbox,
  Instagram,
  MessageSquareHeart,
  ShieldCheck,
  Sparkles,
  Users,
  Workflow,
  Zap,
} from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Badge } from "@/components/ui";

const FEATURES = [
  {
    icon: MessageSquareHeart,
    title: "AI Comment Replies",
    description:
      "Detect new Instagram comments, filter spam automatically, prevent duplicates, and send contextual replies in your brand voice.",
  },
  {
    icon: Bot,
    title: "Context-Aware DM Automation",
    description:
      "Handle product, pricing, shipping, and booking inquiries 24/7 with intent detection, lead scoring, and seamless human handoff.",
  },
  {
    icon: Workflow,
    title: "Visual Automation Builder",
    description:
      "Trigger workflows from keywords or intents with 7 ready-made templates for e-commerce, creators, local stores, and agencies.",
  },
  {
    icon: BookOpen,
    title: "Grounded Knowledge Base",
    description:
      "Upload FAQs, catalogs, pricing, and policies. Strict grounding prevents AI from inventing discounts, stock, or policies.",
  },
  {
    icon: Inbox,
    title: "Unified Team Inbox",
    description:
      "Manage conversations in one place with search, tags, internal notes, team assignment, manual replies, and instant AI pause/resume.",
  },
  {
    icon: BarChart3,
    title: "Actionable Analytics",
    description:
      "Track automated reply rates, leads generated, response times, top intents, and human handoffs with interactive date-filtered charts.",
  },
];

const PLANS = [
  {
    name: "Free",
    price: "$0",
    description: "Test automations with one Instagram account.",
    features: [
      "1 Instagram Professional account",
      "100 AI replies / month",
      "Basic comment & DM rules",
      "Unified inbox & KB (10 docs)",
    ],
    cta: "Start Free",
    popular: false,
  },
  {
    name: "Starter",
    price: "$29",
    description: "For growing creators & local businesses.",
    features: [
      "2 Instagram accounts",
      "1,500 AI replies / month",
      "All 5 AI reply styles",
      "Lead detection & spam filter",
      "3 team seats",
    ],
    cta: "Choose Starter",
    popular: false,
  },
  {
    name: "Pro",
    price: "$79",
    description: "Built for e-commerce brands scaling fast.",
    features: [
      "5 Instagram accounts",
      "7,500 AI replies / month",
      "Approval queue & AI drafts",
      "200 Knowledge Base docs",
      "10 team seats + audit logs",
    ],
    cta: "Start Pro Trial",
    popular: true,
  },
  {
    name: "Agency",
    price: "$199",
    description: "Multi-brand power for marketing agencies.",
    features: [
      "20 Instagram accounts",
      "35,000 AI replies / month",
      "50 team seats & RBAC",
      "1,000 Knowledge Base docs",
      "Dedicated onboarding & SLA",
    ],
    cta: "Scale with Agency",
    popular: false,
  },
];

const FAQS = [
  {
    q: "Does SocialReply AI use Meta's official Instagram API?",
    a: "Yes. We integrate strictly with Meta's official Instagram Graph API v21.0 and signed webhooks. We never scrape, ask for Instagram passwords, or use unofficial automation.",
  },
  {
    q: "How do you prevent the AI from making up prices or policies?",
    a: "Every reply passes through our strict Knowledge Base grounding layer. If a customer asks something missing from your business documents, the AI triggers your safe fallback and flags a human.",
  },
  {
    q: "Can I approve replies manually before they go out?",
    a: "Absolutely. Switch between Manual Approval Mode and Full Auto Mode anytime, and pause AI on any individual conversation from the Unified Inbox.",
  },
  {
    q: "What if I don't have Meta App Review approved yet?",
    a: "SocialReply AI includes a clearly labeled Development / Demo Mode with a webhook simulator so your team can test comment replies, DMs, rules, and KB grounding immediately.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/">
            <BrandLogo size="md" />
          </Link>
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-muted-foreground">
            <a href="#features" className="hover:text-foreground transition-colors">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-foreground transition-colors">
              How it works
            </a>
            <a href="#pricing" className="hover:text-foreground transition-colors">
              Pricing
            </a>
            <a href="#faq" className="hover:text-foreground transition-colors">
              FAQ
            </a>
          </nav>
          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            <Link
              href="/login"
              className="hidden sm:inline-flex h-9 items-center rounded-lg px-3.5 text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            >
              Log in
            </Link>
            <Link
              href="/signup"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg gradient-primary px-4 text-sm font-semibold transition-all"
            >
              Get Started <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden pt-16 pb-20 sm:pt-24 sm:pb-28">
        <div className="pointer-events-none absolute inset-x-0 -top-40 -z-10 transform-gpu overflow-hidden blur-3xl">
          <div className="mx-auto h-[420px] w-[900px] bg-gradient-to-tr from-indigo-500/25 via-purple-500/20 to-blue-500/25 rounded-full" />
        </div>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <Badge variant="indigo" className="mb-5 px-3 py-1 text-xs">
              <Sparkles className="h-3.5 w-3.5" /> Official Meta Graph API &amp; Grounded AI
            </Badge>
            <h1 className="text-4xl font-extrabold tracking-tight sm:text-6xl leading-[1.08]">
              Turn Instagram conversations{" "}
              <span className="gradient-text">into customers.</span>
            </h1>
            <p className="mt-6 text-lg text-muted-foreground leading-relaxed">
              SocialReply AI automatically replies to Instagram comments, handles DMs from your
              verified business knowledge base, captures high-intent leads, and hands complex chats
              to your team.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link
                href="/signup"
                className="w-full sm:w-auto inline-flex h-12 items-center justify-center gap-2 rounded-xl gradient-primary px-7 text-sm font-semibold shadow-glow transition-all"
              >
                Start Free Workspace <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="w-full sm:w-auto inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-border bg-card px-7 text-sm font-semibold hover:bg-muted transition-colors"
              >
                Explore Demo Dashboard
              </Link>
            </div>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-5 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-500" /> Zero password collection
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Zap className="h-4 w-4 text-indigo-500" /> Avg reply in 1.4s
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-4 w-4 text-purple-500" /> Multi-tenant team RBAC
              </span>
            </div>
          </div>

          {/* Interactive-looking Preview Card */}
          <div className="mx-auto mt-14 max-w-5xl rounded-3xl border border-border bg-card p-3 sm:p-5 shadow-glow">
            <div className="grid gap-4 md:grid-cols-12">
              {/* Left mock thread */}
              <div className="md:col-span-7 rounded-2xl border border-border bg-background p-4 sm:p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-border pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-pink-500 to-orange-400 text-white">
                      <Instagram className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold">@elena.glows</p>
                      <p className="text-[11px] text-muted-foreground">Instagram DM · Price Inquiry</p>
                    </div>
                  </div>
                  <Badge variant="success">Lead Score 88</Badge>
                </div>

                <div className="space-y-3 text-sm">
                  <div className="max-w-[85%] rounded-2xl rounded-tl-sm bg-muted px-4 py-2.5">
                    Hi! How much is the Glow Starter Bundle and do you offer free shipping?
                  </div>
                  <div className="ml-auto max-w-[88%] rounded-2xl rounded-tr-sm bg-gradient-to-r from-indigo-600 to-purple-600 px-4 py-2.5 text-white shadow-sm">
                    <div className="mb-1 flex items-center gap-1.5 text-[10px] font-medium text-indigo-100">
                      <Sparkles className="h-3 w-3" /> SocialReply AI · 94% Confidence
                    </div>
                    Hi Elena! The Glow Starter Bundle is $99 (saves you $25). Since it&apos;s over $65,
                    standard US shipping (2–4 business days) is completely free!
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-muted-foreground">
                  <span>Grounded in:</span>
                  <Badge variant="outline">Product Catalogue &amp; Pricing</Badge>
                  <Badge variant="outline">Shipping &amp; Return Policy</Badge>
                </div>
              </div>

              {/* Right mock stats */}
              <div className="md:col-span-5 grid grid-cols-2 gap-3 content-between">
                {[
                  { label: "Auto-Reply Rate", value: "82%", note: "Comments + DMs" },
                  { label: "Avg Response", value: "1.4s", note: "vs 4h manual" },
                  { label: "Leads Captured", value: "47", note: "This month" },
                  { label: "Spam Filtered", value: "100%", note: "Auto-ignored" },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-2xl border border-border bg-muted/35 p-4"
                  >
                    <p className="text-[11px] font-medium text-muted-foreground">{stat.label}</p>
                    <p className="mt-1.5 text-2xl font-bold tracking-tight gradient-text">
                      {stat.value}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">{stat.note}</p>
                  </div>
                ))}
                <div className="col-span-2 rounded-2xl border border-indigo-500/20 bg-indigo-500/8 p-4">
                  <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                    Strict Anti-Hallucination Guardrails
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                    Prompt-injection defense, confidence thresholds, and instant escalation to human
                    agents when refund or complaint keywords appear.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="border-t border-border bg-muted/20 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Everything Instagram businesses need in one platform
            </h2>
            <p className="mt-3 text-muted-foreground">
              Built for small businesses, creators, e-commerce brands, local studios, and agencies.
            </p>
          </div>
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="group rounded-2xl border border-border bg-card p-6 shadow-soft transition-all hover:-translate-y-0.5 hover:border-indigo-500/40"
                >
                  <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500/15 to-purple-500/15 text-indigo-600 dark:text-indigo-400">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-semibold">{feat.title}</h3>
                  <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                    {feat.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center mb-12">
            <h2 className="text-3xl font-bold tracking-tight">Live in under 5 minutes</h2>
            <p className="mt-2 text-muted-foreground">
              Secure Meta OAuth setup with an instant Demo Mode sandbox whenever you need it.
            </p>
          </div>
          <div className="grid gap-6 md:grid-cols-3">
            {[
              {
                step: "01",
                title: "Connect Instagram",
                body: "Link your Instagram Professional account via official Meta OAuth — or spin up a Demo Mode account to test right away.",
              },
              {
                step: "02",
                title: "Train Your Knowledge Base",
                body: "Add products, pricing, FAQs, shipping policies, and business hours so every AI reply stays 100% factual.",
              },
              {
                step: "03",
                title: "Automate & Convert",
                body: "Launch keyword rules, pick your reply style, capture leads automatically, and jump in anytime from the Unified Inbox.",
              },
            ].map((item) => (
              <div
                key={item.step}
                className="relative rounded-2xl border border-border bg-card p-6"
              >
                <span className="text-3xl font-black text-indigo-600/20 dark:text-indigo-400/25">
                  {item.step}
                </span>
                <h3 className="mt-2 text-lg font-semibold">{item.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="border-t border-border bg-muted/20 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center mb-12">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Simple, scalable pricing
            </h2>
            <p className="mt-2 text-muted-foreground">
              Start free and upgrade as your Instagram conversation volume grows.
            </p>
          </div>
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {PLANS.map((plan) => (
              <div
                key={plan.name}
                className={`relative flex flex-col rounded-2xl border p-6 bg-card ${
                  plan.popular
                    ? "border-indigo-500 shadow-glow ring-1 ring-indigo-500/30"
                    : "border-border shadow-soft"
                }`}
              >
                {plan.popular && (
                  <Badge variant="indigo" className="absolute -top-3 left-6">
                    Most Popular
                  </Badge>
                )}
                <h3 className="text-lg font-bold">{plan.name}</h3>
                <p className="mt-1 text-xs text-muted-foreground">{plan.description}</p>
                <div className="mt-5 flex items-baseline gap-1">
                  <span className="text-4xl font-extrabold tracking-tight">{plan.price}</span>
                  <span className="text-xs text-muted-foreground">/ month</span>
                </div>
                <ul className="mt-6 flex-1 space-y-2.5 text-sm">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-muted-foreground">
                      <Check className="h-4 w-4 shrink-0 text-emerald-500 mt-0.5" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <Link
                  href="/signup"
                  className={`mt-6 inline-flex h-10 items-center justify-center rounded-xl text-sm font-semibold transition-all ${
                    plan.popular
                      ? "gradient-primary"
                      : "border border-border bg-background hover:bg-muted"
                  }`}
                >
                  {plan.cta}
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl font-bold tracking-tight text-center mb-10">
            Frequently asked questions
          </h2>
          <div className="grid gap-4">
            {FAQS.map((item) => (
              <div key={item.q} className="rounded-2xl border border-border bg-card p-5">
                <h3 className="text-sm font-semibold">{item.q}</h3>
                <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{item.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border bg-card py-10">
        <div className="mx-auto flex max-w-7xl flex-col sm:flex-row items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <BrandLogo size="sm" />
          <p className="text-xs text-muted-foreground">
            © {new Date().getFullYear()} SocialReply AI. Built with official Meta Instagram Graph API standards.
          </p>
          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            <Link href="/login" className="hover:text-foreground">
              Login
            </Link>
            <Link href="/signup" className="hover:text-foreground">
              Sign Up
            </Link>
            <Link href="/help" className="hover:text-foreground">
              Help Center
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
