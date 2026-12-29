"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Check, CreditCard } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  NoticeBanner,
  PageHeader,
} from "@/components/ui";
import { formatCurrency } from "@/lib/utils";

interface Plan {
  id: string;
  code: string;
  name: string;
  description: string;
  priceMonthly: number;
  priceAnnual: number;
  maxAccounts: number;
  maxAiRepliesPerMonth: number;
  maxTeamMembers: number;
  maxKbDocs: number;
  features: string[];
  isPopular: boolean;
}

interface BillingData {
  plans: Plan[];
  subscription: {
    status: string;
    billingCycle: string;
    billingMode: string;
    currentPeriodEnd: string;
    plan: Plan;
  } | null;
  usage: {
    periodKey: string;
    aiRepliesUsed: number;
    commentsHandled: number;
    dmsHandled: number;
    leadsCaptured: number;
  };
  counts: { accounts: number; teamMembers: number; kbDocs: number };
  payments: Array<{
    id: string;
    invoiceNumber: string;
    description: string;
    amountCents: number;
    status: string;
    createdAt: string;
  }>;
  stripeConfig: { configured: boolean; mode: string };
}

export default function BillingPage() {
  const [data, setData] = useState<BillingData | null>(null);
  const [cycle, setCycle] = useState<"MONTHLY" | "ANNUAL">("MONTHLY");
  const [busyPlan, setBusyPlan] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/billing");
    if (res.ok) setData(await res.json());
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function selectPlan(planCode: string) {
    setBusyPlan(planCode);
    setNotice(null);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planCode, billingCycle: cycle }),
      });
      const json = await res.json();
      setNotice({
        tone: res.ok ? "success" : "error",
        text: json.message || json.error || "Updated.",
      });
      await load();
    } finally {
      setBusyPlan(null);
    }
  }

  if (!data) {
    return <div className="p-8 text-sm text-muted-foreground">Loading billing…</div>;
  }

  const currentPlan = data.subscription?.plan;

  const meters = currentPlan
    ? [
        {
          label: "AI Replies (this month)",
          used: data.usage.aiRepliesUsed,
          max: currentPlan.maxAiRepliesPerMonth,
        },
        {
          label: "Connected IG Accounts",
          used: data.counts.accounts,
          max: currentPlan.maxAccounts,
        },
        {
          label: "Team Seats",
          used: data.counts.teamMembers,
          max: currentPlan.maxTeamMembers,
        },
        {
          label: "Knowledge Base Docs",
          used: data.counts.kbDocs,
          max: currentPlan.maxKbDocs,
        },
      ]
    : [];

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Subscription & Billing"
        description="Track monthly usage limits, manage your subscription tier, and view invoice history."
        badge={
          <Badge variant={data.stripeConfig.configured ? "success" : "warning"}>
            Billing: {data.stripeConfig.mode}
          </Badge>
        }
        actions={
          <div className="inline-flex rounded-xl border border-border bg-card p-1">
            {(["MONTHLY", "ANNUAL"] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCycle(c)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  cycle === c ? "bg-indigo-600 text-white" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {c === "MONTHLY" ? "Monthly" : "Annual (Save ~17%)"}
              </button>
            ))}
          </div>
        }
      />

      {!data.stripeConfig.configured && (
        <NoticeBanner tone="warning" title="Stripe Demo Mode">
          No <code>STRIPE_SECRET_KEY</code> detected. Plan switches apply immediately in Demo Mode with no real charge. Configure Stripe keys and webhook secret for live payments.
        </NoticeBanner>
      )}
      {notice && <NoticeBanner tone={notice.tone}>{notice.text}</NoticeBanner>}

      {/* Usage Meters */}
      <Card>
        <CardHeader>
          <CardTitle>
            Current Plan: {currentPlan?.name || "Free"}{" "}
            <Badge variant="success" className="ml-2">
              {data.subscription?.status || "ACTIVE"}
            </Badge>
          </CardTitle>
          <CardDescription>
            Billing period: {data.usage.periodKey}
            {data.subscription?.currentPeriodEnd &&
              ` · Renews ${new Date(data.subscription.currentPeriodEnd).toLocaleDateString()}`}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {meters.map((m) => {
            const pct = Math.min(100, Math.round((m.used / Math.max(1, m.max)) * 100));
            return (
              <div key={m.label} className="rounded-xl border border-border bg-muted/25 p-3.5">
                <p className="text-[11px] font-medium text-muted-foreground">{m.label}</p>
                <p className="mt-1 text-lg font-bold">
                  {m.used.toLocaleString()}{" "}
                  <span className="text-xs font-normal text-muted-foreground">
                    / {m.max.toLocaleString()}
                  </span>
                </p>
                <div className="mt-2 h-2 w-full rounded-full bg-muted overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      pct > 85
                        ? "bg-rose-500"
                        : "bg-gradient-to-r from-indigo-600 to-purple-600"
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Plans Grid */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {data.plans.map((p) => {
          const isCurrent = currentPlan?.code === p.code;
          const displayPrice = cycle === "ANNUAL" ? p.priceAnnual : p.priceMonthly;
          return (
            <Card
              key={p.id}
              className={`relative p-5 flex flex-col ${
                p.isPopular ? "border-indigo-500 shadow-glow" : ""
              }`}
            >
              {p.isPopular && (
                <Badge variant="indigo" className="absolute -top-2.5 left-5">
                  Most Popular
                </Badge>
              )}
              <h3 className="text-lg font-bold">{p.name}</h3>
              <p className="mt-1 text-xs text-muted-foreground">{p.description}</p>
              <div className="mt-4 flex items-baseline gap-1">
                <span className="text-3xl font-extrabold">{formatCurrency(displayPrice)}</span>
                <span className="text-xs text-muted-foreground">/ mo</span>
              </div>
              <ul className="mt-4 flex-1 space-y-2 text-xs text-muted-foreground">
                {p.features.map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <Check className="h-3.5 w-3.5 text-emerald-500 shrink-0 mt-0.5" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <Button
                className="mt-5 w-full"
                variant={isCurrent ? "outline" : p.isPopular ? "primary" : "secondary"}
                disabled={isCurrent}
                loading={busyPlan === p.code}
                onClick={() => selectPlan(p.code)}
              >
                {isCurrent ? "Current Plan" : `Switch to ${p.name}`}
              </Button>
            </Card>
          );
        })}
      </div>

      {/* Billing History */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-indigo-600" /> Billing History
          </CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {data.payments.length === 0 ? (
            <p className="text-xs text-muted-foreground">No invoices yet.</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="pb-2 font-medium">Invoice</th>
                  <th className="pb-2 font-medium">Description</th>
                  <th className="pb-2 font-medium">Status</th>
                  <th className="pb-2 font-medium text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {data.payments.map((inv) => (
                  <tr key={inv.id}>
                    <td className="py-2.5 font-mono">{inv.invoiceNumber}</td>
                    <td className="py-2.5">{inv.description}</td>
                    <td className="py-2.5">
                      <Badge variant={inv.status === "PAID" ? "success" : "warning"}>
                        {inv.status}
                      </Badge>
                    </td>
                    <td className="py-2.5 text-right font-semibold">
                      {formatCurrency(inv.amountCents)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
