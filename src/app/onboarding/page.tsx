"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Instagram, Sparkles, Workflow, Building2, ArrowRight, ArrowLeft } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button, Card, Input, Label, NoticeBanner, Select, Textarea } from "@/components/ui";
import { REPLY_STYLES, AUTOMATION_TEMPLATES } from "@/lib/templates";

const STEPS = [
  { id: 1, title: "Business Profile", icon: Building2 },
  { id: 2, title: "AI Voice", icon: Sparkles },
  { id: 3, title: "Connect Instagram", icon: Instagram },
  { id: 4, title: "First Rule", icon: Workflow },
];

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [metaConfigured, setMetaConfigured] = useState(false);
  const [demoHandle, setDemoHandle] = useState("mybrand.demo");
  const [connected, setConnected] = useState(false);

  const [bizName, setBizName] = useState("");
  const [industry, setIndustry] = useState("E-commerce");
  const [website, setWebsite] = useState("");
  const [description, setDescription] = useState("");
  const [style, setStyle] = useState<string>("friendly");
  const [replyMode, setReplyMode] = useState<"approval" | "auto">("approval");
  const [customInstructions, setCustomInstructions] = useState("");
  const [selectedTemplate, setSelectedTemplate] = useState("price_inquiry");

  useEffect(() => {
    fetch("/api/settings/profile")
      .then((r) => {
        if (r.status === 401) router.push("/login");
        return r.json();
      })
      .then((data) => {
        if (data.business) {
          setBizName(data.business.name || "");
          setIndustry(data.business.industry || "E-commerce");
          setWebsite(data.business.website || "");
          setDescription(data.business.description || "");
          setDemoHandle(
            (data.business.name || "mybrand")
              .toLowerCase()
              .replace(/[^a-z0-9]/g, "")
              .slice(0, 18) + ".demo"
          );
        }
        if (data.integrations?.meta?.configured) {
          setMetaConfigured(true);
        }
      })
      .catch(() => {});
  }, [router]);

  async function saveBusinessAndNext() {
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/settings/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          business: {
            name: bizName,
            industry,
            website: website || null,
            description: description || null,
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
          },
          onboardingStep: 2,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not save business profile.");
        return;
      }
      setStep(2);
    } finally {
      setLoading(false);
    }
  }

  async function saveAiAndNext() {
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/ai/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          defaultStyle: style,
          replyMode,
          commentAutoReply: true,
          dmAutoReply: true,
          customInstructions,
          ignoreSpam: true,
          preventDuplicates: true,
          confidenceThreshold: 0.65,
          handoffKeywords: ["human", "agent", "refund", "complaint", "manager"],
          fallbackMessage:
            "Thanks for reaching out! I've flagged this for our team so a specialist can reply shortly.",
          strictGrounding: true,
        }),
      });
      if (!res.ok) {
        const d = await res.json();
        setError(d.error || "Failed to save AI settings.");
        return;
      }
      setStep(3);
    } finally {
      setLoading(false);
    }
  }

  async function connectDemoAccount() {
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/instagram/demo-connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: demoHandle, name: bizName }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not connect demo account.");
        return;
      }
      setConnected(true);
    } finally {
      setLoading(false);
    }
  }

  async function finishOnboarding() {
    setError("");
    setLoading(true);
    try {
      const tpl = AUTOMATION_TEMPLATES.find((t) => t.templateKey === selectedTemplate);
      if (tpl) {
        await fetch("/api/automations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...tpl, isActive: true }),
        });
      }
      await fetch("/api/settings/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ onboardingStep: 4, onboardingCompleted: true }),
      });
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Could not finish onboarding.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="h-16 border-b border-border flex items-center justify-between px-6">
        <BrandLogo size="sm" />
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.push("/dashboard")}
            className="text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            Skip for now
          </button>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10">
        {/* Stepper */}
        <div className="mb-8 grid grid-cols-4 gap-2">
          {STEPS.map((s) => {
            const Icon = s.icon;
            const active = s.id === step;
            const complete = s.id < step;
            return (
              <div
                key={s.id}
                className={`flex flex-col items-center rounded-xl border p-3 text-center transition-all ${
                  active
                    ? "border-indigo-500 bg-indigo-500/8"
                    : complete
                      ? "border-emerald-500/30 bg-emerald-500/5"
                      : "border-border bg-card"
                }`}
              >
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-full mb-1.5 ${
                    complete
                      ? "bg-emerald-500 text-white"
                      : active
                        ? "bg-indigo-600 text-white"
                        : "bg-muted text-muted-foreground"
                  }`}
                >
                  {complete ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                </div>
                <span className="text-[11px] font-medium hidden sm:block">{s.title}</span>
              </div>
            );
          })}
        </div>

        <Card className="p-6 sm:p-8">
          {error && (
            <div className="mb-4">
              <NoticeBanner tone="error">{error}</NoticeBanner>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div>
                <h1 className="text-xl font-bold">Tell us about your business</h1>
                <p className="text-sm text-muted-foreground">
                  This context helps SocialReply AI match your brand voice.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="bizName">Business name</Label>
                  <Input
                    id="bizName"
                    value={bizName}
                    onChange={(e) => setBizName(e.target.value)}
                    placeholder="Velour Botanicals"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="industry">Industry</Label>
                  <Select
                    id="industry"
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                  >
                    <option>E-commerce</option>
                    <option>Creator / Influencer</option>
                    <option>Local Business</option>
                    <option>Marketing Agency</option>
                    <option>Beauty &amp; Wellness</option>
                    <option>SaaS / Tech</option>
                    <option>Food &amp; Hospitality</option>
                  </Select>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="website">Website (optional)</Label>
                <Input
                  id="website"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  placeholder="https://yourstore.com"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="desc">Short business description</Label>
                <Textarea
                  id="desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="What do you sell or offer, and what makes your brand unique?"
                />
              </div>
              <div className="flex justify-end pt-2">
                <Button onClick={saveBusinessAndNext} loading={loading}>
                  Continue <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h1 className="text-xl font-bold">Configure your AI reply style</h1>
                <p className="text-sm text-muted-foreground">
                  You can refine these settings and test replies anytime.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {REPLY_STYLES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setStyle(s.id)}
                    className={`rounded-xl border p-3.5 text-left transition-all ${
                      style === s.id
                        ? "border-indigo-500 bg-indigo-500/8 ring-1 ring-indigo-500/30"
                        : "border-border hover:bg-muted/50"
                    }`}
                  >
                    <p className="text-sm font-semibold">{s.label}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{s.description}</p>
                  </button>
                ))}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="replyMode">Default sending mode</Label>
                <Select
                  id="replyMode"
                  value={replyMode}
                  onChange={(e) => setReplyMode(e.target.value as "approval" | "auto")}
                >
                  <option value="approval">Manual Approval (Recommended to start)</option>
                  <option value="auto">Automatic Sending (Instant replies)</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ci">Custom instructions (optional)</Label>
                <Textarea
                  id="ci"
                  value={customInstructions}
                  onChange={(e) => setCustomInstructions(e.target.value)}
                  placeholder="Keep answers under 2 sentences and never promise unverified medical claims."
                />
              </div>
              <div className="flex justify-between pt-2">
                <Button variant="outline" onClick={() => setStep(1)}>
                  <ArrowLeft className="h-4 w-4" /> Back
                </Button>
                <Button onClick={saveAiAndNext} loading={loading}>
                  Continue <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h1 className="text-xl font-bold">Connect your Instagram Professional account</h1>
                <p className="text-sm text-muted-foreground">
                  Requires an Instagram Business or Creator account linked to a Facebook Page.
                </p>
              </div>

              {metaConfigured ? (
                <div className="rounded-2xl border border-indigo-500/30 bg-indigo-500/8 p-5 space-y-3">
                  <p className="text-sm font-semibold">Official Meta OAuth is ready</p>
                  <p className="text-xs text-muted-foreground">
                    Click below to authorize via Meta. We never ask for your Instagram password.
                  </p>
                  <a href="/api/instagram/connect">
                    <Button>
                      <Instagram className="h-4 w-4" /> Connect with Meta
                    </Button>
                  </a>
                </div>
              ) : (
                <NoticeBanner tone="warning" title="Meta App Credentials Not Set (Demo Mode Available)">
                  To enable live Instagram OAuth, configure <code>META_APP_ID</code> and{" "}
                  <code>META_APP_SECRET</code> in your environment. You can connect a clearly
                  labeled <strong>Demo Mode</strong> account now to test the full platform.
                </NoticeBanner>
              )}

              <div className="rounded-2xl border border-border bg-muted/30 p-5 space-y-3">
                <Label htmlFor="demoHandle">Demo Instagram handle</Label>
                <div className="flex gap-2">
                  <Input
                    id="demoHandle"
                    value={demoHandle}
                    onChange={(e) => setDemoHandle(e.target.value)}
                    disabled={connected}
                  />
                  <Button
                    variant="secondary"
                    onClick={connectDemoAccount}
                    loading={loading}
                    disabled={connected}
                  >
                    {connected ? "Connected" : "Connect Demo"}
                  </Button>
                </div>
                {connected && (
                  <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                    ✓ Demo Instagram account @{demoHandle.replace(/^@/, "")} connected!
                  </p>
                )}
              </div>

              <div className="flex justify-between pt-2">
                <Button variant="outline" onClick={() => setStep(2)}>
                  <ArrowLeft className="h-4 w-4" /> Back
                </Button>
                <Button onClick={() => setStep(4)}>
                  Continue <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-5">
              <div>
                <h1 className="text-xl font-bold">Activate your first automation template</h1>
                <p className="text-sm text-muted-foreground">
                  Choose a starter rule to launch right away — you can add more in the Automation Builder.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {AUTOMATION_TEMPLATES.slice(0, 4).map((t) => (
                  <button
                    key={t.templateKey}
                    type="button"
                    onClick={() => setSelectedTemplate(t.templateKey)}
                    className={`rounded-xl border p-4 text-left transition-all ${
                      selectedTemplate === t.templateKey
                        ? "border-indigo-500 bg-indigo-500/8 ring-1 ring-indigo-500/30"
                        : "border-border hover:bg-muted/50"
                    }`}
                  >
                    <p className="text-sm font-semibold">{t.name}</p>
                    <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                      {t.description}
                    </p>
                  </button>
                ))}
              </div>
              <div className="flex justify-between pt-2">
                <Button variant="outline" onClick={() => setStep(3)}>
                  <ArrowLeft className="h-4 w-4" /> Back
                </Button>
                <Button onClick={finishOnboarding} loading={loading}>
                  Launch Dashboard <Sparkles className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </Card>
      </main>
    </div>
  );
}
