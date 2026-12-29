"use client";

import React, { useState } from "react";
import { BookOpen, CheckCircle2, LifeBuoy, Search } from "lucide-react";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  NoticeBanner,
  PageHeader,
  Select,
  Textarea,
} from "@/components/ui";

const GUIDES = [
  {
    title: "Meta Developer App Configuration Checklist",
    body: "1. Create a Business App in developers.facebook.com. 2. Add the Instagram Graph API and Webhooks products. 3. Set OAuth Redirect URI to /api/instagram/callback. 4. Request instagram_basic, instagram_manage_comments, instagram_manage_messages, pages_show_list, and pages_manage_metadata. 5. Configure META_APP_ID, META_APP_SECRET, and META_WEBHOOK_VERIFY_TOKEN in .env.",
  },
  {
    title: "Webhook Signature Verification & Idempotency",
    body: "All POST requests to /api/webhooks/instagram are verified with HMAC-SHA256 using X-Hub-Signature-256 and timing-safe comparison. Duplicate payloads are automatically skipped using SHA-256 event hashing and unique external comment/message IDs.",
  },
  {
    title: "Preventing AI Hallucinations",
    body: "Keep one product, price, or policy per line in the Knowledge Base. Strict grounding ensures SocialReply AI never fabricates discounts or stock levels and triggers your safe fallback message whenever information is missing.",
  },
  {
    title: "Enabling Live OpenAI & Stripe Billing",
    body: "Set OPENAI_API_KEY (and optional OPENAI_MODEL) to switch from the deterministic local fallback engine to live OpenAI generation. Set STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET to enable production Stripe billing.",
  },
];

export default function HelpPage() {
  const [search, setSearch] = useState("");
  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState("meta_setup");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const filtered = GUIDES.filter(
    (g) =>
      g.title.toLowerCase().includes(search.toLowerCase()) ||
      g.body.toLowerCase().includes(search.toLowerCase())
  );

  async function submitTicket(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setResult(null);
    try {
      const res = await fetch("/api/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject, category, message }),
      });
      const data = await res.json();
      if (!res.ok) {
        setResult({ tone: "error", text: data.error || "Could not submit ticket." });
      } else {
        setSubject("");
        setMessage("");
        setResult({
          tone: "success",
          text: `${data.message} (Ticket #${data.ticket.id.slice(-6)})`,
        });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Help & Support"
        description="Setup guides for Meta Developer Apps, webhooks, AI grounding, and direct support requests."
      />

      <div className="relative max-w-lg">
        <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search setup guides & troubleshooting…"
          className="pl-9"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-4">
          {filtered.map((g) => (
            <Card key={g.title}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <BookOpen className="h-4 w-4 text-indigo-600" /> {g.title}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground leading-relaxed">{g.body}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="lg:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <LifeBuoy className="h-4 w-4 text-purple-600" />
                Contact Support
              </CardTitle>
              <CardDescription>
                Submit a support request directly to your workspace ticket log.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={submitTicket} className="space-y-3.5">
                {result && (
                  <NoticeBanner tone={result.tone}>
                    <span className="inline-flex items-center gap-1.5">
                      {result.tone === "success" && <CheckCircle2 className="h-3.5 w-3.5" />}
                      {result.text}
                    </span>
                  </NoticeBanner>
                )}
                <div className="space-y-1.5">
                  <Label>Subject</Label>
                  <Input
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Need help with Meta webhook review"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Category</Label>
                  <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                    <option value="meta_setup">Meta / Instagram Setup</option>
                    <option value="ai_quality">AI Reply Quality &amp; KB</option>
                    <option value="billing">Billing &amp; Subscription</option>
                    <option value="bug">Bug Report</option>
                    <option value="general">General Question</option>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Details</Label>
                  <Textarea
                    required
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Describe your issue or setup question…"
                  />
                </div>
                <Button type="submit" className="w-full" loading={busy}>
                  Submit Support Request
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
