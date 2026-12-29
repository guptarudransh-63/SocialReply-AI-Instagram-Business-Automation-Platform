"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Trash2, Workflow, Zap, Edit3 } from "lucide-react";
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
  Modal,
  NoticeBanner,
  PageHeader,
  Select,
  Switch,
  Textarea,
} from "@/components/ui";
import { REPLY_STYLES } from "@/lib/templates";

interface AutomationRule {
  id: string;
  name: string;
  description: string;
  templateKey: string | null;
  isActive: boolean;
  triggerEvent: "COMMENT_CREATED" | "DM_RECEIVED" | "BOTH";
  matchType: "KEYWORDS" | "INTENT" | "ALL";
  keywords: string[];
  replyMode: "AI" | "TEMPLATE" | "HYBRID";
  replyTemplate: string;
  aiInstructions: string;
  replyStyle: string;
  followUpActions: string[];
  handoffToHuman: boolean;
  priority: number;
  triggerCount: number;
}

type RuleForm = {
  id?: string;
  name: string;
  description: string;
  templateKey?: string | null;
  isActive: boolean;
  triggerEvent: "COMMENT_CREATED" | "DM_RECEIVED" | "BOTH";
  matchType: "KEYWORDS" | "INTENT" | "ALL";
  keywordsText: string;
  replyMode: "AI" | "TEMPLATE" | "HYBRID";
  replyTemplate: string;
  aiInstructions: string;
  replyStyle: string;
  followUpText: string;
  handoffToHuman: boolean;
  priority: number;
};

const EMPTY_FORM: RuleForm = {
  name: "",
  description: "",
  isActive: true,
  triggerEvent: "BOTH",
  matchType: "KEYWORDS",
  keywordsText: "",
  replyMode: "AI",
  replyTemplate: "",
  aiInstructions: "",
  replyStyle: "friendly",
  followUpText: "tag:automated",
  handoffToHuman: false,
  priority: 10,
};

export default function AutomationsPage() {
  const [rules, setRules] = useState<AutomationRule[]>([]);
  const [templates, setTemplates] = useState<Array<Record<string, unknown>>>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<RuleForm>(EMPTY_FORM);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/automations");
    if (res.ok) {
      const data = await res.json();
      setRules(data.rules);
      setTemplates(data.templates);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function openNew() {
    setForm(EMPTY_FORM);
    setError("");
    setModalOpen(true);
  }

  function openFromTemplate(tpl: Record<string, unknown>) {
    setForm({
      name: String(tpl.name || ""),
      description: String(tpl.description || ""),
      templateKey: String(tpl.templateKey || ""),
      isActive: true,
      triggerEvent: (tpl.triggerEvent as RuleForm["triggerEvent"]) || "BOTH",
      matchType: (tpl.matchType as RuleForm["matchType"]) || "KEYWORDS",
      keywordsText: Array.isArray(tpl.keywords) ? tpl.keywords.join(", ") : "",
      replyMode: (tpl.replyMode as RuleForm["replyMode"]) || "AI",
      replyTemplate: String(tpl.replyTemplate || ""),
      aiInstructions: String(tpl.aiInstructions || ""),
      replyStyle: String(tpl.replyStyle || "friendly"),
      followUpText: Array.isArray(tpl.followUpActions) ? tpl.followUpActions.join(", ") : "",
      handoffToHuman: Boolean(tpl.handoffToHuman),
      priority: Number(tpl.priority ?? 10),
    });
    setError("");
    setModalOpen(true);
  }

  function openEdit(r: AutomationRule) {
    setForm({
      id: r.id,
      name: r.name,
      description: r.description,
      templateKey: r.templateKey,
      isActive: r.isActive,
      triggerEvent: r.triggerEvent,
      matchType: r.matchType,
      keywordsText: r.keywords.join(", "),
      replyMode: r.replyMode,
      replyTemplate: r.replyTemplate,
      aiInstructions: r.aiInstructions,
      replyStyle: r.replyStyle,
      followUpText: r.followUpActions.join(", "),
      handoffToHuman: r.handoffToHuman,
      priority: r.priority,
    });
    setError("");
    setModalOpen(true);
  }

  async function saveRule(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const payload = {
      name: form.name,
      description: form.description,
      templateKey: form.templateKey ?? null,
      isActive: form.isActive,
      triggerEvent: form.triggerEvent,
      matchType: form.matchType,
      keywords: form.keywordsText
        .split(",")
        .map((k) => k.trim())
        .filter(Boolean),
      replyMode: form.replyMode,
      replyTemplate: form.replyTemplate,
      aiInstructions: form.aiInstructions,
      replyStyle: form.replyStyle,
      followUpActions: form.followUpText
        .split(",")
        .map((k) => k.trim())
        .filter(Boolean),
      handoffToHuman: form.handoffToHuman,
      priority: Number(form.priority),
    };
    try {
      const res = await fetch(form.id ? `/api/automations/${form.id}` : "/api/automations", {
        method: form.id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not save rule.");
        return;
      }
      setModalOpen(false);
      setToast(form.id ? "Automation rule updated." : "Automation rule created!");
      setTimeout(() => setToast(""), 3000);
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function toggleRule(rule: AutomationRule) {
    await fetch(`/api/automations/${rule.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !rule.isActive }),
    });
    await load();
  }

  async function deleteRule(rule: AutomationRule) {
    if (!confirm(`Delete automation rule "${rule.name}"?`)) return;
    await fetch(`/api/automations/${rule.id}`, { method: "DELETE" });
    await load();
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Automation Builder"
        description="Design trigger-based workflows for Instagram comments and DMs with AI grounding, templates, and human handoff."
        actions={
          <Button onClick={openNew}>
            <Plus className="h-4 w-4" /> Create Rule
          </Button>
        }
      />

      {toast && <NoticeBanner tone="success">{toast}</NoticeBanner>}

      {/* Active Rules List */}
      <div className="space-y-3">
        {rules.length === 0 ? (
          <EmptyState
            icon={<Workflow className="h-6 w-6" />}
            title="No automation rules yet"
            description="Create a custom rule or pick one of the 7 predefined templates below."
            action={<Button onClick={openNew}>Create First Rule</Button>}
          />
        ) : (
          rules.map((r) => (
            <Card key={r.id} className="p-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold">{r.name}</h3>
                    <Badge variant="indigo">{r.triggerEvent.replace(/_/g, " ")}</Badge>
                    <Badge variant="outline">{r.replyMode}</Badge>
                    {r.handoffToHuman && <Badge variant="warning">Human Handoff</Badge>}
                  </div>
                  <p className="text-xs text-muted-foreground">{r.description}</p>
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-[11px] text-muted-foreground">Keywords:</span>
                    {r.keywords.length === 0 ? (
                      <Badge variant="secondary">Matches ALL messages</Badge>
                    ) : (
                      r.keywords.map((k) => (
                        <Badge key={k} variant="secondary">
                          {k}
                        </Badge>
                      ))
                    )}
                    <span className="ml-2 text-[11px] text-muted-foreground">
                      · Priority {r.priority} · Triggered {r.triggerCount}×
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <Switch
                    checked={r.isActive}
                    onCheckedChange={() => toggleRule(r)}
                    aria-label={`Toggle ${r.name}`}
                  />
                  <Button size="sm" variant="outline" onClick={() => openEdit(r)}>
                    <Edit3 className="h-3.5 w-3.5" /> Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-rose-600 hover:bg-rose-500/10"
                    onClick={() => deleteRule(r)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </Card>
          ))
        )}
      </div>

      {/* Templates Gallery */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Zap className="h-4 w-4 text-indigo-600" />
            Predefined Automation Templates
          </CardTitle>
          <CardDescription>
            Launch proven workflows in one click and customize keywords or tone to match your business.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {templates.map((tpl) => (
            <div
              key={String(tpl.templateKey)}
              className="flex flex-col justify-between rounded-xl border border-border bg-muted/25 p-4"
            >
              <div>
                <h4 className="text-sm font-semibold">{String(tpl.name)}</h4>
                <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                  {String(tpl.description)}
                </p>
              </div>
              <Button
                size="sm"
                variant="secondary"
                className="mt-3 w-full"
                onClick={() => openFromTemplate(tpl)}
              >
                Use Template
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Rule Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? "Edit Automation Rule" : "Create Automation Rule"}
        description="Configure trigger events, keyword conditions, reply mode, and follow-up actions."
        className="max-w-2xl"
      >
        <form onSubmit={saveRule} className="space-y-4">
          {error && <NoticeBanner tone="error">{error}</NoticeBanner>}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="rName">Rule name</Label>
              <Input
                id="rName"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rPriority">Priority (lower runs first)</Label>
              <Input
                id="rPriority"
                type="number"
                min={0}
                max={100}
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: Number(e.target.value) })}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rDesc">Description</Label>
            <Input
              id="rDesc"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label>Trigger event</Label>
              <Select
                value={form.triggerEvent}
                onChange={(e) =>
                  setForm({ ...form, triggerEvent: e.target.value as RuleForm["triggerEvent"] })
                }
              >
                <option value="BOTH">Comments &amp; DMs</option>
                <option value="COMMENT_CREATED">Comments only</option>
                <option value="DM_RECEIVED">DMs only</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Match type</Label>
              <Select
                value={form.matchType}
                onChange={(e) =>
                  setForm({ ...form, matchType: e.target.value as RuleForm["matchType"] })
                }
              >
                <option value="KEYWORDS">Keywords / Phrases</option>
                <option value="INTENT">Detected Intent</option>
                <option value="ALL">All Messages</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Reply mode</Label>
              <Select
                value={form.replyMode}
                onChange={(e) =>
                  setForm({ ...form, replyMode: e.target.value as RuleForm["replyMode"] })
                }
              >
                <option value="AI">AI Grounded Reply</option>
                <option value="TEMPLATE">Fixed Template</option>
                <option value="HYBRID">Hybrid (AI + Template)</option>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Keywords / phrases (comma-separated)</Label>
            <Input
              value={form.keywordsText}
              onChange={(e) => setForm({ ...form, keywordsText: e.target.value })}
              placeholder="price, how much, cost, bundle"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Reply style</Label>
              <Select
                value={form.replyStyle}
                onChange={(e) => setForm({ ...form, replyStyle: e.target.value })}
              >
                {REPLY_STYLES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Follow-up actions (comma-separated)</Label>
              <Input
                value={form.followUpText}
                onChange={(e) => setForm({ ...form, followUpText: e.target.value })}
                placeholder="mark:lead, tag:price-inquiry"
              />
            </div>
          </div>
          {form.replyMode !== "AI" && (
            <div className="space-y-1.5">
              <Label>Reply template (supports {"{{name}}"} and {"{{username}}"})</Label>
              <Textarea
                value={form.replyTemplate}
                onChange={(e) => setForm({ ...form, replyTemplate: e.target.value })}
              />
            </div>
          )}
          <div className="space-y-1.5">
            <Label>Custom AI instructions for this rule</Label>
            <Textarea
              value={form.aiInstructions}
              onChange={(e) => setForm({ ...form, aiInstructions: e.target.value })}
              placeholder="State verified prices from the Knowledge Base only."
            />
          </div>
          <div className="flex items-center justify-between rounded-xl border border-border p-3">
            <div>
              <p className="text-sm font-medium">Escalate to human agent</p>
              <p className="text-xs text-muted-foreground">
                Automatically pauses AI on matched threads and flags them Pending.
              </p>
            </div>
            <Switch
              checked={form.handoffToHuman}
              onCheckedChange={(v) => setForm({ ...form, handoffToHuman: v })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={busy}>
              Save Rule
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
