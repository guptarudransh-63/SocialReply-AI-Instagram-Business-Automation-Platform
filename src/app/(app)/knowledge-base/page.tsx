"use client";

import React, { useCallback, useEffect, useState } from "react";
import { BookOpen, Edit3, Plus, Search, ShieldCheck, Trash2, Upload } from "lucide-react";
import {
  Badge,
  Button,
  Card,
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
import { formatRelativeTime } from "@/lib/utils";

interface KBDoc {
  id: string;
  title: string;
  category: string;
  content: string;
  sourceFileName: string | null;
  isActive: boolean;
  tokenEstimate: number;
  updatedAt: string;
}

const CATEGORIES = [
  "ALL",
  "BUSINESS_INFO",
  "PRODUCT",
  "SERVICE",
  "PRICING",
  "FAQ",
  "POLICY",
  "CONTACT",
];

export default function KnowledgeBasePage() {
  const [docs, setDocs] = useState<KBDoc[]>([]);
  const [totalTokens, setTotalTokens] = useState(0);
  const [category, setCategory] = useState("ALL");
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<KBDoc | null>(null);
  const [title, setTitle] = useState("");
  const [docCat, setDocCat] = useState("FAQ");
  const [content, setContent] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (category !== "ALL") params.set("category", category);
    if (search.trim()) params.set("q", search.trim());
    const res = await fetch(`/api/knowledge-base?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setDocs(data.docs);
      setTotalTokens(data.totalTokens);
    }
  }, [category, search]);

  useEffect(() => {
    load();
  }, [load]);

  function openNew() {
    setEditing(null);
    setTitle("");
    setDocCat("FAQ");
    setContent("");
    setFileName(null);
    setError("");
    setModalOpen(true);
  }

  function openEdit(d: KBDoc) {
    setEditing(d);
    setTitle(d.title);
    setDocCat(d.category);
    setContent(d.content);
    setFileName(d.sourceFileName);
    setError("");
    setModalOpen(true);
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 200_000) {
      setError("File must be smaller than 200 KB.");
      return;
    }
    const text = await file.text();
    setContent(text.slice(0, 19000));
    setFileName(file.name);
    if (!title) setTitle(file.name.replace(/\.[^.]+$/, ""));
  }

  async function saveDoc(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch(editing ? `/api/knowledge-base/${editing.id}` : "/api/knowledge-base", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          category: docCat,
          content,
          sourceFileName: fileName,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not save document.");
        return;
      }
      setModalOpen(false);
      setToast(editing ? "Document updated." : "Document added to AI Knowledge Base!");
      setTimeout(() => setToast(""), 3000);
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(d: KBDoc) {
    await fetch(`/api/knowledge-base/${d.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !d.isActive }),
    });
    await load();
  }

  async function deleteDoc(d: KBDoc) {
    if (!confirm(`Delete "${d.title}" from the Knowledge Base?`)) return;
    await fetch(`/api/knowledge-base/${d.id}`, { method: "DELETE" });
    await load();
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="AI Business Knowledge Base"
        description="Provide verified business facts, pricing, catalogs, FAQs, and policies so the AI never hallucinates."
        badge={
          <Badge variant="indigo">
            <ShieldCheck className="h-3 w-3" /> {totalTokens.toLocaleString()} active tokens
          </Badge>
        }
        actions={
          <Button onClick={openNew}>
            <Plus className="h-4 w-4" /> Add Document
          </Button>
        }
      />

      {toast && <NoticeBanner tone="success">{toast}</NoticeBanner>}

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products, pricing, FAQs, or policies…"
            className="pl-9"
          />
        </div>
        <Select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="sm:w-52"
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c === "ALL" ? "All Categories" : c.replace(/_/g, " ")}
            </option>
          ))}
        </Select>
      </div>

      {docs.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-6 w-6" />}
          title="No knowledge base documents found"
          description="Add your product catalogue, pricing, return policy, or FAQs so SocialReply AI gives strictly factual answers."
          action={<Button onClick={openNew}>Add First Document</Button>}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {docs.map((d) => (
            <Card key={d.id} className="p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Badge variant="indigo">{d.category.replace(/_/g, " ")}</Badge>
                    <h3 className="mt-2 text-base font-semibold">{d.title}</h3>
                  </div>
                  <Switch
                    checked={d.isActive}
                    onCheckedChange={() => toggleActive(d)}
                    aria-label={`Toggle ${d.title}`}
                  />
                </div>
                <p className="mt-2 text-xs text-muted-foreground line-clamp-4 whitespace-pre-line leading-relaxed">
                  {d.content}
                </p>
              </div>
              <div className="flex items-center justify-between border-t border-border pt-3 text-[11px] text-muted-foreground">
                <span>
                  ~{d.tokenEstimate} tokens · Updated {formatRelativeTime(d.updatedAt)}
                </span>
                <div className="flex gap-1.5">
                  <Button size="sm" variant="outline" onClick={() => openEdit(d)}>
                    <Edit3 className="h-3.5 w-3.5" /> Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-rose-600 hover:bg-rose-500/10"
                    onClick={() => deleteDoc(d)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Knowledge Document" : "Add Knowledge Document"}
        description="Paste verified facts or upload a .txt, .md, .csv, or .json file."
        className="max-w-2xl"
      >
        <form onSubmit={saveDoc} className="space-y-4">
          {error && <NoticeBanner tone="error">{error}</NoticeBanner>}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="docTitle">Document title</Label>
              <Input
                id="docTitle"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Product Catalogue & Pricing"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="docCat">Category</Label>
              <Select
                id="docCat"
                value={docCat}
                onChange={(e) => setDocCat(e.target.value)}
              >
                {CATEGORIES.filter((c) => c !== "ALL").map((c) => (
                  <option key={c} value={c}>
                    {c.replace(/_/g, " ")}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-dashed border-border bg-muted/30 p-3">
            <div className="text-xs">
              <p className="font-medium">Upload text file (optional)</p>
              <p className="text-muted-foreground">
                {fileName ? `Loaded: ${fileName}` : ".txt, .md, .csv, or .json up to 200 KB"}
              </p>
            </div>
            <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium hover:bg-muted">
              <Upload className="h-3.5 w-3.5" /> Choose File
              <input
                type="file"
                accept=".txt,.md,.csv,.json"
                className="sr-only"
                onChange={handleFileUpload}
              />
            </label>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="docContent">Verified content</Label>
            <Textarea
              id="docContent"
              required
              className="min-h-[200px] font-mono text-xs"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Put each product, price, policy, or FAQ on its own line for best retrieval accuracy."
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={busy}>
              Save Document
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
