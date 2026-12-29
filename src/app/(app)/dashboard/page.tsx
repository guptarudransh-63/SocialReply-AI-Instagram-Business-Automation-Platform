"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowUpRight,
  BookOpen,
  Check,
  Clock,
  Inbox,
  Instagram,
  MessageSquare,
  Sparkles,
  TrendingUp,
  Workflow,
  X,
  Zap,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  NoticeBanner,
  PageHeader,
  Skeleton,
} from "@/components/ui";
import { formatRelativeTime, formatResponseTime } from "@/lib/utils";

interface DashboardData {
  session: { name: string; businessName: string };
  integrations: {
    meta: { configured: boolean; mode: string };
    ai: { configured: boolean; mode: string; model: string };
  };
  kpis: {
    totalEvents7d: number;
    automatedRate: number;
    leads7d: number;
    avgResponseTimeMs: number;
    pendingApprovals: number;
    activeRulesCount: number;
    kbDocsCount: number;
  };
  usage: { aiRepliesUsed: number; commentsHandled: number; dmsHandled: number; leadsCaptured: number };
  plan: { name: string; code: string; maxAiRepliesPerMonth: number } | null;
  accounts: Array<{
    id: string;
    username: string;
    connectionMode: string;
    status: string;
    followersCount: number;
  }>;
  pendingComments: Array<{
    id: string;
    authorUsername: string;
    text: string;
    replyText: string | null;
    intent: string | null;
    aiConfidence: number | null;
    createdAt: string;
  }>;
  recentConversations: Array<{
    id: string;
    participantName: string;
    participantUsername: string;
    lastMessagePreview: string;
    lastMessageAt: string;
    status: string;
    isLead: boolean;
    aiPaused: boolean;
  }>;
  trend7d: Array<{ date: string; dms: number; comments: number }>;
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/dashboard");
      if (res.ok) {
        setData(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCommentAction(id: string, action: "SEND" | "IGNORE") {
    setBusyId(id);
    try {
      const res = await fetch(`/api/comments/${id}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (res.ok) {
        setToast(action === "SEND" ? "Comment reply sent!" : "Comment ignored.");
        setTimeout(() => setToast(""), 3000);
        await load();
      }
    } finally {
      setBusyId(null);
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    );
  }

  if (!data) {
    return (
      <NoticeBanner tone="error">
        Unable to load dashboard data. Please refresh the page.
      </NoticeBanner>
    );
  }

  const usagePct = data.plan
    ? Math.min(100, Math.round((data.usage.aiRepliesUsed / Math.max(1, data.plan.maxAiRepliesPerMonth)) * 100))
    : 0;

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title={`Good day, ${data.session.name.split(" ")[0]}`}
        description="Monitor Instagram conversations, pending AI approvals, and automation performance."
        badge={
          <Badge variant={data.integrations.meta.configured ? "success" : "warning"}>
            Meta: {data.integrations.meta.mode}
          </Badge>
        }
        actions={
          <>
            <Link href="/instagram">
              <Button variant="outline" size="sm">
                <Instagram className="h-4 w-4" /> Test Simulator
              </Button>
            </Link>
            <Link href="/automations">
              <Button size="sm">
                <Workflow className="h-4 w-4" /> New Automation
              </Button>
            </Link>
          </>
        }
      />

      {toast && <NoticeBanner tone="success">{toast}</NoticeBanner>}

      {(!data.integrations.meta.configured || !data.integrations.ai.configured) && (
        <NoticeBanner tone="warning" title="Development / Demo Mode Active">
          {!data.integrations.meta.configured && (
            <span>
              Meta API credentials are not configured — Instagram accounts &amp; events run in safe Demo Mode.{" "}
            </span>
          )}
          {!data.integrations.ai.configured && (
            <span>
              <code>OPENAI_API_KEY</code> is unset — AI replies use our deterministic local Knowledge Base engine.{" "}
            </span>
          )}
          <Link href="/help" className="underline font-semibold">
            View setup guide →
          </Link>
        </NoticeBanner>
      )}

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: "Interactions (7d)",
            value: data.kpis.totalEvents7d.toLocaleString(),
            sub: `${data.kpis.automatedRate}% automated`,
            icon: MessageSquare,
            color: "text-indigo-600 dark:text-indigo-400 bg-indigo-500/10",
          },
          {
            label: "Avg Response Time",
            value: formatResponseTime(data.kpis.avgResponseTimeMs),
            sub: "AI-powered instant replies",
            icon: Clock,
            color: "text-blue-600 dark:text-blue-400 bg-blue-500/10",
          },
          {
            label: "Leads Captured (7d)",
            value: data.kpis.leads7d.toLocaleString(),
            sub: "From comments & DMs",
            icon: TrendingUp,
            color: "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10",
          },
          {
            label: "Pending Approvals",
            value: data.kpis.pendingApprovals.toLocaleString(),
            sub: `${data.kpis.activeRulesCount} active rules · ${data.kpis.kbDocsCount} KB docs`,
            icon: Sparkles,
            color: "text-purple-600 dark:text-purple-400 bg-purple-500/10",
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Card key={kpi.label} className="p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">{kpi.label}</p>
                  <p className="mt-1.5 text-2xl font-bold tracking-tight">{kpi.value}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">{kpi.sub}</p>
                </div>
                <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${kpi.color}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Charts + Usage */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Conversation Activity (Last 7 Days)</CardTitle>
              <CardDescription>Daily Instagram DMs and comments handled</CardDescription>
            </div>
            <Link href="/analytics">
              <Button variant="ghost" size="sm">
                Full Analytics <ArrowUpRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.trend7d} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gradDms" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gradComments" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.18} />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid hsl(var(--border))",
                      background: "hsl(var(--card))",
                      fontSize: "12px",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="dms"
                    name="Direct Messages"
                    stroke="#6366f1"
                    strokeWidth={2}
                    fill="url(#gradDms)"
                  />
                  <Area
                    type="monotone"
                    dataKey="comments"
                    name="Comments"
                    stroke="#3b82f6"
                    strokeWidth={2}
                    fill="url(#gradComments)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-4 flex flex-col">
          <CardHeader>
            <CardTitle>Monthly Quota &amp; Accounts</CardTitle>
            <CardDescription>
              {data.plan ? `${data.plan.name} Plan` : "Free Plan"} usage this billing period
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1 space-y-5">
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-medium">AI Replies Used</span>
                <span className="text-muted-foreground">
                  {data.usage.aiRepliesUsed.toLocaleString()} /{" "}
                  {(data.plan?.maxAiRepliesPerMonth ?? 100).toLocaleString()}
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-purple-600 transition-all"
                  style={{ width: `${usagePct}%` }}
                />
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Connected Instagram Accounts
              </p>
              {data.accounts.length === 0 ? (
                <Link
                  href="/instagram"
                  className="block rounded-xl border border-dashed border-border p-3 text-center text-xs text-muted-foreground hover:bg-muted/40"
                >
                  + Connect Instagram account
                </Link>
              ) : (
                data.accounts.map((acc) => (
                  <div
                    key={acc.id}
                    className="flex items-center justify-between rounded-xl border border-border bg-muted/30 p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">@{acc.username}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {acc.followersCount.toLocaleString()} followers
                      </p>
                    </div>
                    <Badge variant={acc.connectionMode === "LIVE" ? "success" : "warning"}>
                      {acc.connectionMode}
                    </Badge>
                  </div>
                ))
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2">
              <Link href="/knowledge-base">
                <Button variant="outline" size="sm" className="w-full">
                  <BookOpen className="h-3.5 w-3.5" /> Train KB
                </Button>
              </Link>
              <Link href="/ai-settings">
                <Button variant="outline" size="sm" className="w-full">
                  <Zap className="h-3.5 w-3.5" /> AI Lab
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Pending approvals & Recent conversations */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Pending Comment Approvals</CardTitle>
              <CardDescription>Review AI-drafted replies before posting</CardDescription>
            </div>
            <Badge variant="indigo">{data.pendingComments.length}</Badge>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.pendingComments.length === 0 ? (
              <EmptyState
                icon={<Check className="h-5 w-5" />}
                title="All caught up!"
                description="No comment replies are waiting for manual approval right now."
              />
            ) : (
              data.pendingComments.map((c) => (
                <div
                  key={c.id}
                  className="rounded-xl border border-border bg-muted/25 p-3.5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold">@{c.authorUsername}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">&ldquo;{c.text}&rdquo;</p>
                    </div>
                    {c.aiConfidence !== null && (
                      <Badge variant="success">{Math.round(c.aiConfidence * 100)}% conf</Badge>
                    )}
                  </div>
                  {c.replyText && (
                    <div className="rounded-lg border border-indigo-500/20 bg-indigo-500/5 px-3 py-2 text-xs">
                      <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                        AI Draft:{" "}
                      </span>
                      {c.replyText}
                    </div>
                  )}
                  <div className="flex items-center justify-between pt-0.5">
                    <span className="text-[11px] text-muted-foreground">
                      {formatRelativeTime(c.createdAt)}
                    </span>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busyId === c.id}
                        onClick={() => handleCommentAction(c.id, "IGNORE")}
                      >
                        <X className="h-3.5 w-3.5" /> Ignore
                      </Button>
                      <Button
                        size="sm"
                        loading={busyId === c.id}
                        onClick={() => handleCommentAction(c.id, "SEND")}
                      >
                        <Check className="h-3.5 w-3.5" /> Approve &amp; Reply
                      </Button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Conversations</CardTitle>
              <CardDescription>Latest Instagram DM threads</CardDescription>
            </div>
            <Link href="/inbox">
              <Button variant="ghost" size="sm">
                Open Inbox <ArrowUpRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {data.recentConversations.length === 0 ? (
              <EmptyState
                icon={<Inbox className="h-5 w-5" />}
                title="No conversations yet"
                description="Use the Instagram Event Simulator or connect a live account to receive DMs."
              />
            ) : (
              data.recentConversations.map((c) => (
                <Link
                  key={c.id}
                  href={`/inbox?id=${c.id}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border p-3 hover:bg-muted/40 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold truncate">{c.participantName}</p>
                      <span className="text-xs text-muted-foreground">@{c.participantUsername}</span>
                      {c.isLead && <Badge variant="success">Lead</Badge>}
                      {c.aiPaused && <Badge variant="warning">Paused</Badge>}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {c.lastMessagePreview}
                    </p>
                  </div>
                  <span className="shrink-0 text-[11px] text-muted-foreground">
                    {formatRelativeTime(c.lastMessageAt)}
                  </span>
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
