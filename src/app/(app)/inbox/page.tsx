"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Bot,
  CheckCircle2,
  Inbox as InboxIcon,
  Pause,
  Play,
  Search,
  Send,
  Sparkles,
  StickyNote,
  Tag,
  UserCheck,
} from "lucide-react";
import {
  Badge,
  Button,
  EmptyState,
  Input,
  NoticeBanner,
  PageHeader,
  Select,
  Textarea,
} from "@/components/ui";
import { formatRelativeTime } from "@/lib/utils";

interface ConvoListItem {
  id: string;
  participantUsername: string;
  participantName: string;
  channel: string;
  status: string;
  intent: string | null;
  isLead: boolean;
  leadScore: number;
  aiPaused: boolean;
  lastMessagePreview: string;
  lastMessageAt: string;
  unreadCount: number;
  tags: string[];
  assignedTo: { id: string; name: string } | null;
  instagramAccount: { username: string; connectionMode: string };
}

interface FullConvo extends ConvoListItem {
  messages: Array<{
    id: string;
    direction: string;
    senderType: string;
    body: string;
    status: string;
    aiConfidence: number | null;
    kbSources: string[];
    createdAt: string;
    senderUser?: { name: string } | null;
  }>;
  notes: Array<{
    id: string;
    body: string;
    createdAt: string;
    author: { name: string };
  }>;
}

interface TeamOption {
  userId: string | null;
  name: string;
  status: string;
}

function InboxContent() {
  const searchParams = useSearchParams();
  const [list, setList] = useState<ConvoListItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(searchParams.get("id"));
  const [active, setActive] = useState<FullConvo | null>(null);
  const [teamMembers, setTeamMembers] = useState<TeamOption[]>([]);
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [search, setSearch] = useState("");
  const [replyText, setReplyText] = useState("");
  const [noteText, setNoteText] = useState("");
  const [newTag, setNewTag] = useState("");
  const [busy, setBusy] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const [notice, setNotice] = useState("");

  const loadList = useCallback(async () => {
    const params = new URLSearchParams();
    if (filterStatus !== "ALL") params.set("status", filterStatus);
    if (search.trim()) params.set("q", search.trim());
    const res = await fetch(`/api/conversations?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setList(data.conversations);
      if (!selectedId && data.conversations.length > 0) {
        setSelectedId(data.conversations[0].id);
      }
    }
  }, [filterStatus, search, selectedId]);

  const loadActive = useCallback(async (id: string) => {
    const res = await fetch(`/api/conversations/${id}`);
    if (res.ok) {
      const data = await res.json();
      setActive(data.conversation);
    }
  }, []);

  useEffect(() => {
    loadList();
  }, [loadList]);

  useEffect(() => {
    fetch("/api/team")
      .then((r) => (r.ok ? r.json() : { members: [] }))
      .then((d) =>
        setTeamMembers(
          (d.members || []).filter((m: TeamOption) => m.status === "ACTIVE" && m.userId)
        )
      )
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (selectedId) loadActive(selectedId);
  }, [selectedId, loadActive]);

  async function patchConvo(payload: Record<string, unknown>) {
    if (!active) return;
    const res = await fetch(`/api/conversations/${active.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      await loadActive(active.id);
      await loadList();
    }
  }

  async function handleSendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!active || !replyText.trim()) return;
    setBusy(true);
    setNotice("");
    try {
      const res = await fetch(`/api/conversations/${active.id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: replyText.trim() }),
      });
      if (res.ok) {
        setReplyText("");
        await loadActive(active.id);
        await loadList();
      } else {
        const d = await res.json();
        setNotice(d.error || "Failed to send message.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleGenerateDraft() {
    if (!active) return;
    setDrafting(true);
    setNotice("");
    try {
      const res = await fetch(`/api/conversations/${active.id}/draft`, {
        method: "POST",
      });
      const data = await res.json();
      if (res.ok && data.draft?.replyText) {
        setReplyText(data.draft.replyText);
        setNotice(
          `AI draft generated (${Math.round(data.draft.confidence * 100)}% confidence${
            data.draft.kbSources?.length
              ? ` · grounded in ${data.draft.kbSources.join(", ")}`
              : ""
          })`
        );
      }
    } finally {
      setDrafting(false);
    }
  }

  async function handleAddNote(e: React.FormEvent) {
    e.preventDefault();
    if (!active || !noteText.trim()) return;
    const res = await fetch(`/api/conversations/${active.id}/notes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: noteText.trim() }),
    });
    if (res.ok) {
      setNoteText("");
      await loadActive(active.id);
    }
  }

  async function handleAddTag(e: React.FormEvent) {
    e.preventDefault();
    if (!active || !newTag.trim()) return;
    const updatedTags = Array.from(new Set([...active.tags, newTag.trim().toLowerCase()]));
    setNewTag("");
    await patchConvo({ tags: updatedTags });
  }

  return (
    <div className="space-y-4 animate-fade-in">
      <PageHeader
        title="Unified Inbox"
        description="Search conversations, pause or resume AI, add internal notes, assign teammates, and reply manually."
      />

      <div className="grid gap-4 lg:grid-cols-12 min-h-[640px]">
        {/* Left: Thread List */}
        <div className="lg:col-span-4 xl:col-span-3 flex flex-col rounded-2xl border border-border bg-card overflow-hidden">
          <div className="p-3 border-b border-border space-y-2.5">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search @handle or message…"
                className="pl-9 h-9 text-xs"
              />
            </div>
            <div className="flex gap-1 overflow-x-auto">
              {["ALL", "OPEN", "PENDING", "RESOLVED"].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setFilterStatus(st)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    filterStatus === st
                      ? "bg-indigo-600 text-white"
                      : "bg-muted text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-border/70 max-h-[580px]">
            {list.length === 0 ? (
              <div className="p-6 text-center text-xs text-muted-foreground">
                No conversations match your filter.
              </div>
            ) : (
              list.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`w-full p-3.5 text-left transition-colors ${
                    selectedId === item.id
                      ? "bg-indigo-500/8 border-l-2 border-l-indigo-600"
                      : "hover:bg-muted/40"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold truncate">{item.participantName}</span>
                    <span className="text-[10px] text-muted-foreground shrink-0">
                      {formatRelativeTime(item.lastMessageAt)}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">@{item.participantUsername}</p>
                  <p className="mt-1 truncate text-xs text-muted-foreground">
                    {item.lastMessagePreview}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {item.isLead && <Badge variant="success">Lead</Badge>}
                    {item.aiPaused && <Badge variant="warning">AI Paused</Badge>}
                    {item.status === "RESOLVED" && <Badge variant="secondary">Resolved</Badge>}
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Center: Message Thread */}
        <div className="lg:col-span-8 xl:col-span-6 flex flex-col rounded-2xl border border-border bg-card overflow-hidden">
          {!active ? (
            <div className="flex-1 flex items-center justify-center p-8">
              <EmptyState
                icon={<InboxIcon className="h-6 w-6" />}
                title="Select a conversation"
                description="Choose a thread from the left list to view messages and respond."
              />
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-bold">{active.participantName}</h2>
                    <span className="text-xs text-muted-foreground">
                      @{active.participantUsername}
                    </span>
                    <Badge variant="outline">{active.instagramAccount.connectionMode}</Badge>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Intent: {active.intent || "general"} · Lead score: {active.leadScore}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant={active.aiPaused ? "secondary" : "outline"}
                    onClick={() => patchConvo({ aiPaused: !active.aiPaused })}
                  >
                    {active.aiPaused ? (
                      <>
                        <Play className="h-3.5 w-3.5" /> Resume AI
                      </>
                    ) : (
                      <>
                        <Pause className="h-3.5 w-3.5" /> Pause AI
                      </>
                    )}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      patchConvo({
                        status: active.status === "RESOLVED" ? "OPEN" : "RESOLVED",
                      })
                    }
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {active.status === "RESOLVED" ? "Reopen" : "Resolve"}
                  </Button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3 max-h-[430px] bg-muted/15">
                {active.messages.map((m) => {
                  const isOut = m.direction === "OUTBOUND";
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${isOut ? "items-end" : "items-start"}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                          isOut
                            ? m.senderType === "AI"
                              ? "bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-tr-sm"
                              : "bg-foreground text-background rounded-tr-sm"
                            : "bg-card border border-border rounded-tl-sm"
                        }`}
                      >
                        {isOut && (
                          <div className="mb-1 flex items-center gap-1.5 text-[10px] opacity-85">
                            {m.senderType === "AI" ? (
                              <>
                                <Bot className="h-3 w-3" /> SocialReply AI
                                {m.aiConfidence !== null &&
                                  ` · ${Math.round(m.aiConfidence * 100)}%`}
                              </>
                            ) : (
                              <>
                                <UserCheck className="h-3 w-3" />{" "}
                                {m.senderUser?.name || "Agent"}
                              </>
                            )}
                          </div>
                        )}
                        <p>{m.body}</p>
                      </div>
                      <span className="mt-1 px-1 text-[10px] text-muted-foreground">
                        {formatRelativeTime(m.createdAt)}
                        {m.status === "PENDING_APPROVAL" && " · Pending approval"}
                        {m.kbSources.length > 0 && ` · KB: ${m.kbSources.join(", ")}`}
                      </span>
                    </div>
                  );
                })}
              </div>

              <form onSubmit={handleSendReply} className="border-t border-border p-3 space-y-2">
                {notice && <NoticeBanner tone="info">{notice}</NoticeBanner>}
                <Textarea
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Write a reply or generate an AI draft grounded in your Knowledge Base…"
                  className="min-h-[70px]"
                />
                <div className="flex items-center justify-between gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={handleGenerateDraft}
                    loading={drafting}
                  >
                    <Sparkles className="h-3.5 w-3.5" /> Generate AI Draft
                  </Button>
                  <Button type="submit" size="sm" loading={busy} disabled={!replyText.trim()}>
                    <Send className="h-3.5 w-3.5" /> Send Reply
                  </Button>
                </div>
              </form>
            </>
          )}
        </div>

        {/* Right: Customer Context & Internal Notes */}
        <div className="lg:col-span-12 xl:col-span-3 space-y-4">
          {active && (
            <>
              <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Assignment &amp; Status
                </h3>
                <Select
                  value={active.assignedTo?.id || ""}
                  onChange={(e) =>
                    patchConvo({ assignedToId: e.target.value || null })
                  }
                >
                  <option value="">Unassigned</option>
                  {teamMembers.map((m) => (
                    <option key={m.userId!} value={m.userId!}>
                      {m.name}
                    </option>
                  ))}
                </Select>

                <div className="pt-2 space-y-2">
                  <p className="text-xs font-medium flex items-center gap-1.5">
                    <Tag className="h-3.5 w-3.5 text-muted-foreground" /> Tags
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {active.tags.map((t) => (
                      <Badge key={t} variant="indigo">
                        {t}
                        <button
                          type="button"
                          onClick={() =>
                            patchConvo({ tags: active.tags.filter((x) => x !== t) })
                          }
                          className="ml-1 hover:text-rose-500"
                          aria-label={`Remove tag ${t}`}
                        >
                          ×
                        </button>
                      </Badge>
                    ))}
                  </div>
                  <form onSubmit={handleAddTag} className="flex gap-1.5">
                    <Input
                      value={newTag}
                      onChange={(e) => setNewTag(e.target.value)}
                      placeholder="Add tag…"
                      className="h-8 text-xs"
                    />
                    <Button type="submit" size="sm" variant="outline">
                      Add
                    </Button>
                  </form>
                </div>
              </div>

              <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <StickyNote className="h-3.5 w-3.5" /> Internal Notes
                </h3>
                <form onSubmit={handleAddNote} className="space-y-2">
                  <Textarea
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    placeholder="Private team note (never sent to customer)…"
                    className="min-h-[60px] text-xs"
                  />
                  <Button type="submit" size="sm" variant="secondary" className="w-full">
                    Save Note
                  </Button>
                </form>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {active.notes.map((n) => (
                    <div key={n.id} className="rounded-lg bg-muted/50 p-2.5 text-xs">
                      <p className="font-semibold">{n.author.name}</p>
                      <p className="mt-0.5 text-muted-foreground">{n.body}</p>
                      <p className="mt-1 text-[10px] text-muted-foreground/75">
                        {formatRelativeTime(n.createdAt)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function InboxPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-muted-foreground">Loading inbox…</div>}>
      <InboxContent />
    </Suspense>
  );
}
