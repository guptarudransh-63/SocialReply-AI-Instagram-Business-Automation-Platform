"use client";

import React, { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import {
  Badge,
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
  Textarea,
} from "@/components/ui";

export default function SettingsPage() {
  const [userName, setUserName] = useState("");
  const [email, setEmail] = useState("");
  const [bizName, setBizName] = useState("");
  const [industry, setIndustry] = useState("");
  const [website, setWebsite] = useState("");
  const [supportEmail, setSupportEmail] = useState("");
  const [timezone, setTimezone] = useState("UTC");
  const [description, setDescription] = useState("");
  const [retentionDays, setRetentionDays] = useState(180);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [integrations, setIntegrations] = useState<Record<string, { configured?: boolean; mode?: string }> | null>(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    fetch("/api/settings/profile")
      .then((r) => r.json())
      .then((d) => {
        if (d.user) {
          setUserName(d.user.name || "");
          setEmail(d.user.email || "");
        }
        if (d.business) {
          setBizName(d.business.name || "");
          setIndustry(d.business.industry || "");
          setWebsite(d.business.website || "");
          setSupportEmail(d.business.supportEmail || "");
          setTimezone(d.business.timezone || "UTC");
          setDescription(d.business.description || "");
          setRetentionDays(d.business.dataRetentionDays || 180);
        }
        setIntegrations(d.integrations || null);
      });
  }, []);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setToast(null);
    try {
      const res = await fetch("/api/settings/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userName,
          business: {
            name: bizName,
            industry,
            website: website || null,
            supportEmail: supportEmail || null,
            timezone,
            description: description || null,
            dataRetentionDays: Number(retentionDays),
          },
        }),
      });
      const d = await res.json();
      setToast({
        tone: res.ok ? "success" : "error",
        text: res.ok ? "Profile & business settings saved." : d.error || "Failed to save.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setToast(null);
    try {
      const res = await fetch("/api/settings/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const d = await res.json();
      if (!res.ok) {
        setToast({ tone: "error", text: d.error || "Password update failed." });
      } else {
        setCurrentPassword("");
        setNewPassword("");
        setToast({ tone: "success", text: "Password updated securely." });
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Profile & Account Settings"
        description="Manage your personal profile, business details, security, data retention, and integration health."
      />

      {toast && <NoticeBanner tone={toast.tone}>{toast.text}</NoticeBanner>}

      <div className="grid gap-6 lg:grid-cols-12">
        <form onSubmit={saveProfile} className="lg:col-span-7 space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>User &amp; Business Profile</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Your name</Label>
                  <Input value={userName} onChange={(e) => setUserName(e.target.value)} required />
                </div>
                <div className="space-y-1.5">
                  <Label>Login email</Label>
                  <Input value={email} disabled />
                </div>
                <div className="space-y-1.5">
                  <Label>Business name</Label>
                  <Input value={bizName} onChange={(e) => setBizName(e.target.value)} required />
                </div>
                <div className="space-y-1.5">
                  <Label>Industry</Label>
                  <Input value={industry} onChange={(e) => setIndustry(e.target.value)} required />
                </div>
                <div className="space-y-1.5">
                  <Label>Website</Label>
                  <Input value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://" />
                </div>
                <div className="space-y-1.5">
                  <Label>Support email</Label>
                  <Input value={supportEmail} onChange={(e) => setSupportEmail(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Timezone</Label>
                  <Input value={timezone} onChange={(e) => setTimezone(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Data retention (days)</Label>
                  <Input
                    type="number"
                    min={30}
                    max={1095}
                    value={retentionDays}
                    onChange={(e) => setRetentionDays(Number(e.target.value))}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Business description</Label>
                <Textarea value={description} onChange={(e) => setDescription(e.target.value)} />
              </div>
              <div className="flex justify-end">
                <Button type="submit" loading={saving}>
                  Save Profile
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Change Password</CardTitle>
              <CardDescription>
                Passwords are stored as salted bcrypt hashes (cost 12).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Current password</Label>
                  <Input
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>New password</Label>
                  <Input
                    type="password"
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <Button
                  type="button"
                  variant="secondary"
                  loading={saving}
                  disabled={!currentPassword || !newPassword}
                  onClick={changePassword}
                >
                  Update Password
                </Button>
              </div>
            </CardContent>
          </Card>
        </form>

        <div className="lg:col-span-5 space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-500" />
                Server Integration Status
              </CardTitle>
              <CardDescription>
                API keys remain strictly server-side and are never exposed to your browser.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {integrations &&
                [
                  { label: "Meta Instagram Graph API", status: integrations.meta },
                  { label: "OpenAI API", status: integrations.ai },
                  { label: "Stripe Billing", status: integrations.stripe },
                  { label: "Google OAuth", status: integrations.googleAuth },
                  { label: "Email Provider (Resend)", status: integrations.email },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between rounded-xl border border-border bg-muted/30 px-3.5 py-2.5 text-xs"
                  >
                    <span className="font-medium">{item.label}</span>
                    <Badge variant={item.status?.configured ? "success" : "warning"}>
                      {item.status?.configured ? "Configured" : "Demo / Unset"}
                    </Badge>
                  </div>
                ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
