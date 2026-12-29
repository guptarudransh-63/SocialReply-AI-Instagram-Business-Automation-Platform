"use client";

import React, { useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Download } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  PageHeader,
  Skeleton,
} from "@/components/ui";
import { csvEscape, formatResponseTime } from "@/lib/utils";

const PIE_COLORS = ["#6366f1", "#8b5cf6", "#3b82f6", "#10b981", "#f59e0b", "#ec4899", "#64748b"];

interface AnalyticsData {
  rangeDays: number;
  summary: {
    totalConversations: number;
    commentsHandled: number;
    dmsHandled: number;
    automatedReplies: number;
    manualReplies: number;
    avgResponseTimeMs: number;
    leadsGenerated: number;
    humanHandoffs: number;
    automationSuccessRate: number;
  };
  trends: Array<{ date: string; dms: number; comments: number; automated: number; leads: number }>;
  intents: Array<{ name: string; value: number }>;
  topRules: Array<{
    id: string;
    name: string;
    triggerEvent: string;
    triggerCount: number;
    isActive: boolean;
    replyMode: string;
  }>;
}

export default function AnalyticsPage() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/analytics?days=${days}`)
      .then((r) => r.json())
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, [days]);

  function exportCsv() {
    if (!data) return;
    const rows = [
      ["Date", "DMs", "Comments", "Automated Replies", "Leads"],
      ...data.trends.map((t) => [t.date, t.dms, t.comments, t.automated, t.leads]),
    ];
    const csv = rows.map((r) => r.map(csvEscape).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `socialreply-analytics-${days}d.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Analytics Dashboard"
        description="Track Instagram automation performance, response speed, leads generated, and human handoffs."
        actions={
          <div className="flex items-center gap-2">
            {[7, 30, 90].map((d) => (
              <Button
                key={d}
                size="sm"
                variant={days === d ? "primary" : "outline"}
                onClick={() => setDays(d)}
              >
                {d}d
              </Button>
            ))}
            <Button size="sm" variant="secondary" onClick={exportCsv} disabled={!data}>
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
          </div>
        }
      />

      {loading || !data ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Total Conversations", value: data.summary.totalConversations },
              { label: "Comments Handled", value: data.summary.commentsHandled },
              { label: "Automated Replies", value: data.summary.automatedReplies },
              {
                label: "Avg Response Time",
                value: formatResponseTime(data.summary.avgResponseTimeMs),
              },
              { label: "Leads Generated", value: data.summary.leadsGenerated },
              { label: "Human Handoffs", value: data.summary.humanHandoffs },
              {
                label: "Automation Success Rate",
                value: `${data.summary.automationSuccessRate}%`,
              },
              { label: "Manual Replies", value: data.summary.manualReplies },
            ].map((k) => (
              <Card key={k.label} className="p-4">
                <p className="text-xs font-medium text-muted-foreground">{k.label}</p>
                <p className="mt-1.5 text-2xl font-bold tracking-tight gradient-text">
                  {k.value}
                </p>
              </Card>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-8">
              <CardHeader>
                <CardTitle>Conversation &amp; Automation Trends</CardTitle>
                <CardDescription>Daily automated replies, DMs, and comments</CardDescription>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.trends} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.18} />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} />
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
                      name="DMs"
                      stroke="#6366f1"
                      fill="#6366f1"
                      fillOpacity={0.18}
                    />
                    <Area
                      type="monotone"
                      dataKey="comments"
                      name="Comments"
                      stroke="#3b82f6"
                      fill="#3b82f6"
                      fillOpacity={0.14}
                    />
                    <Area
                      type="monotone"
                      dataKey="leads"
                      name="Leads"
                      stroke="#10b981"
                      fill="#10b981"
                      fillOpacity={0.15}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="lg:col-span-4">
              <CardHeader>
                <CardTitle>Customer Intent Breakdown</CardTitle>
                <CardDescription>Detected query categories</CardDescription>
              </CardHeader>
              <CardContent className="h-72 flex flex-col items-center justify-center">
                {data.intents.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No intent data in this period.</p>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={data.intents}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={52}
                        outerRadius={82}
                        paddingAngle={3}
                      >
                        {data.intents.map((_, idx) => (
                          <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-6">
              <CardHeader>
                <CardTitle>Channel Volume (Automated vs Manual)</CardTitle>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={[
                      { name: "Comments", count: data.summary.commentsHandled },
                      { name: "DMs", count: data.summary.dmsHandled },
                      { name: "Automated", count: data.summary.automatedReplies },
                      { name: "Manual", count: data.summary.manualReplies },
                      { name: "Leads", count: data.summary.leadsGenerated },
                    ]}
                  >
                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.18} />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#6366f1" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="lg:col-span-6">
              <CardHeader>
                <CardTitle>Top Performing Automation Rules</CardTitle>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground">
                      <th className="pb-2 font-medium">Rule</th>
                      <th className="pb-2 font-medium">Mode</th>
                      <th className="pb-2 font-medium">Status</th>
                      <th className="pb-2 font-medium text-right">Triggers</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {data.topRules.map((r) => (
                      <tr key={r.id}>
                        <td className="py-2.5 font-medium">{r.name}</td>
                        <td className="py-2.5 text-muted-foreground">{r.replyMode}</td>
                        <td className="py-2.5">
                          <Badge variant={r.isActive ? "success" : "secondary"}>
                            {r.isActive ? "Active" : "Paused"}
                          </Badge>
                        </td>
                        <td className="py-2.5 text-right font-semibold">{r.triggerCount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
