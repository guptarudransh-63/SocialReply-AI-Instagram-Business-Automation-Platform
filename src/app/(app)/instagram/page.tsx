"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Copy,
  FlaskConical,
  Instagram,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Webhook,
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
  Input,
  Label,
  NoticeBanner,
  PageHeader,
  Select,
  Textarea,
} from "@/components/ui";
import { formatRelativeTime } from "@/lib/utils";

interface IgAccount {
  id: string;
  igUserId: string;
  username: string;
  name: string;
  accountType: string;
  followersCount: number;
  mediaCount: number;
  connectionMode: "LIVE" | "DEMO";
  status: string;
  webhookSubscribed: boolean;
  permissions: string[];
  lastSyncedAt: string | null;
  lastError: string | null;
  tokenExpiresAt: string | null;
  conversationsCount: number;
  commentsCount: number;
}

interface MetaConfig {
  configured: boolean;
  mode: string;
  graphVersion: string;
  redirectUri: string;
  requiredScopes: string[];
}

export default function InstagramPage() {
  const [accounts, setAccounts] = useState<IgAccount[]>([]);
  const [metaConfig, setMetaConfig] = useState<MetaConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [demoHandle, setDemoHandle] = useState("mybrand.demo");
  const [simType, setSimType] = useState<"COMMENT" | "DM">("COMMENT");
  const [simUser, setSimUser] = useState("maya.buyer");
  const [simText, setSimText] = useState("How much is the Vitamin C serum and is shipping free?");
  const [simResult, setSimResult] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/instagram/accounts");
      if (res.ok) {
        const data = await res.json();
        setAccounts(data.accounts);
        setMetaConfig(data.metaConfig);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleDemoConnect() {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/instagram/demo-connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: demoHandle }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({ tone: "error", text: data.error || "Could not connect demo account." });
        return;
      }
      setMessage({ tone: "success", text: `Demo account @${data.account.username} connected.` });
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function handleSync(id: string) {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/instagram/${id}/sync`, { method: "POST" });
      const data = await res.json();
      setMessage({
        tone: res.ok ? "success" : "error",
        text: data.note || data.error || "Account synced.",
      });
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function handleDisconnect(id: string, username: string) {
    if (!confirm(`Disconnect @${username}? Its encrypted token will be removed.`)) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/instagram/${id}`, { method: "DELETE" });
      if (res.ok) {
        setMessage({ tone: "success", text: `Disconnected @${username}.` });
        await load();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleSimulate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setSimResult("");
    try {
      const res = await fetch("/api/instagram/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: simType, username: simUser, text: simText }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSimResult(`Error: ${data.error}`);
        return;
      }
      setSimResult(
        `Simulated ${data.type} processed → Status: ${data.status}. Check Dashboard or Unified Inbox to inspect the AI reply & grounding!`
      );
      await load();
    } finally {
      setBusy(false);
    }
  }

  const webhookUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/api/webhooks/instagram`
      : "/api/webhooks/instagram";

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Instagram Connections"
        description="Connect Instagram Professional accounts via official Meta OAuth, manage webhooks, or simulate events."
        badge={
          <Badge variant={metaConfig?.configured ? "success" : "warning"}>
            {metaConfig?.configured ? "Live Meta OAuth Ready" : "Demo Mode (Meta keys unset)"}
          </Badge>
        }
        actions={
          metaConfig?.configured ? (
            <a href="/api/instagram/connect">
              <Button>
                <Instagram className="h-4 w-4" /> Connect with Meta OAuth
              </Button>
            </a>
          ) : undefined
        }
      />

      {message && <NoticeBanner tone={message.tone}>{message.text}</NoticeBanner>}

      {!metaConfig?.configured && (
        <NoticeBanner tone="warning" title="Live Meta Integration Not Configured Yet">
          To enable real Instagram OAuth &amp; Webhooks, set <code>META_APP_ID</code>,{" "}
          <code>META_APP_SECRET</code>, and <code>META_WEBHOOK_VERIFY_TOKEN</code> in{" "}
          <code>.env</code> and complete Meta App Review for{" "}
          <code>instagram_manage_comments</code> and <code>instagram_manage_messages</code>.
          We never use scraping or collect Instagram passwords.
        </NoticeBanner>
      )}

      {/* Connected accounts */}
      <div className="grid gap-4 md:grid-cols-2">
        {loading ? (
          <Card className="p-6 h-40 animate-pulse bg-muted/40" />
        ) : accounts.length === 0 ? (
          <div className="md:col-span-2">
            <EmptyState
              icon={<Instagram className="h-6 w-6" />}
              title="No Instagram accounts connected"
              description="Connect your Instagram Professional account with Meta OAuth, or attach a Demo Mode account below to test automations."
            />
          </div>
        ) : (
          accounts.map((acc) => (
            <Card key={acc.id} className="p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-500 via-purple-500 to-indigo-500 text-white">
                    <Instagram className="h-6 w-6" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold">@{acc.username}</h3>
                      <Badge variant={acc.connectionMode === "LIVE" ? "success" : "warning"}>
                        {acc.connectionMode}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {acc.name} · {acc.accountType}
                    </p>
                  </div>
                </div>
                <Badge variant={acc.status === "CONNECTED" ? "success" : "destructive"}>
                  {acc.status}
                </Badge>
              </div>

              <div className="grid grid-cols-3 gap-2 rounded-xl bg-muted/40 p-3 text-center">
                <div>
                  <p className="text-sm font-bold">{acc.followersCount.toLocaleString()}</p>
                  <p className="text-[10px] text-muted-foreground">Followers</p>
                </div>
                <div>
                  <p className="text-sm font-bold">{acc.conversationsCount}</p>
                  <p className="text-[10px] text-muted-foreground">Threads</p>
                </div>
                <div>
                  <p className="text-sm font-bold">{acc.commentsCount}</p>
                  <p className="text-[10px] text-muted-foreground">Comments</p>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {acc.permissions.map((perm) => (
                  <Badge key={perm} variant="outline">
                    <CheckCircle2 className="h-3 w-3 text-emerald-500" /> {perm}
                  </Badge>
                ))}
              </div>

              <div className="flex items-center justify-between text-[11px] text-muted-foreground border-t border-border pt-3">
                <span>
                  Synced {acc.lastSyncedAt ? formatRelativeTime(acc.lastSyncedAt) : "never"}
                  {acc.tokenExpiresAt &&
                    ` · Token exp ${new Date(acc.tokenExpiresAt).toLocaleDateString()}`}
                </span>
                <div className="flex gap-1.5">
                  <Button size="sm" variant="outline" onClick={() => handleSync(acc.id)} disabled={busy}>
                    <RefreshCw className="h-3.5 w-3.5" /> Sync
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-rose-600 hover:bg-rose-500/10"
                    onClick={() => handleDisconnect(acc.id, acc.username)}
                    disabled={busy}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
              {acc.lastError && <NoticeBanner tone="error">{acc.lastError}</NoticeBanner>}
            </Card>
          ))
        )}
      </div>

      {/* Add demo account & Simulator */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FlaskConical className="h-4 w-4 text-indigo-600" />
              Webhook Event Simulator (Demo Mode)
            </CardTitle>
            <CardDescription>
              Test real automation rules, spam detection, Knowledge Base grounding, and inbox delivery without waiting for Meta App Review.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSimulate} className="space-y-3.5">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="simType">Event type</Label>
                  <Select
                    id="simType"
                    value={simType}
                    onChange={(e) => setSimType(e.target.value as "COMMENT" | "DM")}
                  >
                    <option value="COMMENT">New Instagram Comment</option>
                    <option value="DM">Incoming Direct Message</option>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="simUser">Customer @username</Label>
                  <Input
                    id="simUser"
                    value={simUser}
                    onChange={(e) => setSimUser(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="simText">Customer message</Label>
                <Textarea
                  id="simText"
                  value={simText}
                  onChange={(e) => setSimText(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" loading={busy} className="w-full">
                Simulate Incoming {simType === "COMMENT" ? "Comment" : "DM"}
              </Button>
              {simResult && (
                <NoticeBanner tone={simResult.startsWith("Error") ? "error" : "success"}>
                  {simResult}
                </NoticeBanner>
              )}
            </form>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Connect a Demo Mode Account</CardTitle>
              <CardDescription>
                Adds a simulated Instagram Business account with encrypted placeholder token metadata.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex gap-2">
              <Input
                value={demoHandle}
                onChange={(e) => setDemoHandle(e.target.value)}
                placeholder="yourbrand.demo"
              />
              <Button variant="secondary" onClick={handleDemoConnect} loading={busy}>
                Connect Demo
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Webhook className="h-4 w-4 text-blue-600" />
                Meta Webhook Endpoint
              </CardTitle>
              <CardDescription>
                Use this callback URL in Meta Developer Dashboard → Webhooks → Instagram. Verified via HMAC-SHA256.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs font-mono">
                <span className="truncate flex-1">{webhookUrl}</span>
                <button
                  type="button"
                  onClick={() => navigator.clipboard?.writeText(webhookUrl)}
                  aria-label="Copy webhook URL"
                  className="text-muted-foreground hover:text-foreground"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <ShieldCheck className="h-4 w-4 text-emerald-500 shrink-0" />
                <span>
                  OAuth tokens are encrypted at rest with AES-256-GCM and never exposed to the browser.
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
