"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Shield, Trash2, UserPlus } from "lucide-react";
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
  Modal,
  NoticeBanner,
  PageHeader,
  Select,
} from "@/components/ui";
import { formatRelativeTime } from "@/lib/utils";

interface Member {
  id: string;
  role: string;
  status: string;
  email: string;
  name: string;
  assignedConversations: number;
  lastLoginAt: string | null;
  invitedAt: string | null;
}

interface ActivityItem {
  id: string;
  action: string;
  resourceType: string;
  actorName: string;
  createdAt: string;
  details: Record<string, unknown>;
}

export default function TeamPage() {
  const [members, setMembers] = useState<Member[]>([]);
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"ADMIN" | "AGENT">("AGENT");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/team");
    if (res.ok) {
      const data = await res.json();
      setMembers(data.members);
      setActivity(data.activity);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/team", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, role }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not send invite.");
        return;
      }
      setModalOpen(false);
      setEmail("");
      setToast("Team invitation recorded! Configure RESEND_API_KEY to send invitation emails automatically.");
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function updateRole(id: string, nextRole: "ADMIN" | "AGENT") {
    const res = await fetch(`/api/team/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: nextRole }),
    });
    if (res.ok) await load();
  }

  async function removeMember(m: Member) {
    if (!confirm(`Remove ${m.email} from this workspace?`)) return;
    const res = await fetch(`/api/team/${m.id}`, { method: "DELETE" });
    if (res.ok) await load();
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Team Management"
        description="Invite teammates, manage Admin and Agent roles, track assigned chats, and review audit activity."
        actions={
          <Button onClick={() => setModalOpen(true)}>
            <UserPlus className="h-4 w-4" /> Invite Member
          </Button>
        }
      />

      {toast && <NoticeBanner tone="success">{toast}</NoticeBanner>}

      <Card>
        <CardHeader>
          <CardTitle>Workspace Members ({members.length})</CardTitle>
          <CardDescription>
            Role-based access control enforces tenant permissions server-side.
          </CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs text-muted-foreground">
                <th className="pb-3 font-medium">Member</th>
                <th className="pb-3 font-medium">Role</th>
                <th className="pb-3 font-medium">Status</th>
                <th className="pb-3 font-medium text-right">Assigned Chats</th>
                <th className="pb-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {members.map((m) => (
                <tr key={m.id}>
                  <td className="py-3.5">
                    <p className="font-semibold">{m.name}</p>
                    <p className="text-xs text-muted-foreground">{m.email}</p>
                  </td>
                  <td className="py-3.5">
                    {m.role === "OWNER" ? (
                      <Badge variant="indigo">
                        <Shield className="h-3 w-3" /> OWNER
                      </Badge>
                    ) : (
                      <Select
                        className="h-8 w-28 text-xs"
                        value={m.role}
                        onChange={(e) =>
                          updateRole(m.id, e.target.value as "ADMIN" | "AGENT")
                        }
                      >
                        <option value="ADMIN">ADMIN</option>
                        <option value="AGENT">AGENT</option>
                      </Select>
                    )}
                  </td>
                  <td className="py-3.5">
                    <Badge variant={m.status === "ACTIVE" ? "success" : "warning"}>
                      {m.status}
                    </Badge>
                  </td>
                  <td className="py-3.5 text-right font-medium">{m.assignedConversations}</td>
                  <td className="py-3.5 text-right">
                    {m.role !== "OWNER" && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-rose-600 hover:bg-rose-500/10"
                        onClick={() => removeMember(m)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Team &amp; Security Activity Log</CardTitle>
          <CardDescription>Immutable audit trail of important workspace actions.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {activity.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/25 px-3.5 py-2.5 text-xs"
            >
              <div>
                <span className="font-semibold">{item.actorName}</span>{" "}
                <span className="text-muted-foreground">performed</span>{" "}
                <Badge variant="outline">{item.action.replace(/_/g, " ")}</Badge>
              </div>
              <span className="text-muted-foreground">
                {formatRelativeTime(item.createdAt)}
              </span>
            </div>
          ))}
        </CardContent>
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Invite Team Member"
        description="Assign Admin (full settings) or Agent (inbox & approvals) permissions."
      >
        <form onSubmit={handleInvite} className="space-y-4">
          {error && <NoticeBanner tone="error">{error}</NoticeBanner>}
          <div className="space-y-1.5">
            <Label htmlFor="invEmail">Email address</Label>
            <Input
              id="invEmail"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="teammate@company.com"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="invRole">Role</Label>
            <Select
              id="invRole"
              value={role}
              onChange={(e) => setRole(e.target.value as "ADMIN" | "AGENT")}
            >
              <option value="AGENT">Agent — Inbox, notes &amp; reply approvals</option>
              <option value="ADMIN">Admin — Automations, KB, team &amp; billing</option>
            </Select>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={busy}>
              Send Invite
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
