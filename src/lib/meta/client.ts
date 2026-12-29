import { getAppUrl, getIntegrationStatus } from "@/lib/env";
import { withRetry } from "@/lib/retry";

const GRAPH_VERSION = process.env.META_GRAPH_VERSION || "v21.0";
const GRAPH_BASE = `https://graph.facebook.com/${GRAPH_VERSION}`;

export const REQUIRED_META_SCOPES = [
  "instagram_basic",
  "instagram_manage_comments",
  "instagram_manage_messages",
  "pages_show_list",
  "pages_read_engagement",
  "pages_manage_metadata",
];

export function getMetaRedirectUri(): string {
  return process.env.META_REDIRECT_URI?.trim() || `${getAppUrl()}/api/instagram/callback`;
}

export function buildMetaOAuthUrl(state: string): string {
  const appId = process.env.META_APP_ID?.trim();
  if (!appId) {
    throw new Error("META_APP_ID is not configured.");
  }
  const params = new URLSearchParams({
    client_id: appId,
    redirect_uri: getMetaRedirectUri(),
    state,
    scope: REQUIRED_META_SCOPES.join(","),
    response_type: "code",
  });
  return `https://www.facebook.com/${GRAPH_VERSION}/dialog/oauth?${params.toString()}`;
}

async function graphFetch<T>(url: string, init?: RequestInit): Promise<T> {
  return withRetry(
    async () => {
      const res = await fetch(url, {
        ...init,
        signal: AbortSignal.timeout(15_000),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        const message =
          (json as { error?: { message?: string } })?.error?.message ||
          `Meta Graph API error (${res.status})`;
        const err = new Error(message) as Error & { status?: number };
        err.status = res.status;
        throw err;
      }
      return json as T;
    },
    { retries: 2, baseDelayMs: 350 }
  );
}

export async function exchangeCodeForLongLivedToken(code: string): Promise<{
  accessToken: string;
  expiresInSeconds: number;
}> {
  const appId = process.env.META_APP_ID?.trim() || "";
  const appSecret = process.env.META_APP_SECRET?.trim() || "";
  const shortParams = new URLSearchParams({
    client_id: appId,
    client_secret: appSecret,
    redirect_uri: getMetaRedirectUri(),
    code,
  });
  const shortRes = await graphFetch<{ access_token: string; expires_in?: number }>(
    `${GRAPH_BASE}/oauth/access_token?${shortParams.toString()}`
  );

  const longParams = new URLSearchParams({
    grant_type: "fb_exchange_token",
    client_id: appId,
    client_secret: appSecret,
    fb_exchange_token: shortRes.access_token,
  });
  const longRes = await graphFetch<{ access_token: string; expires_in?: number }>(
    `${GRAPH_BASE}/oauth/access_token?${longParams.toString()}`
  );

  return {
    accessToken: longRes.access_token,
    expiresInSeconds: longRes.expires_in ?? 60 * 24 * 60 * 60,
  };
}

export interface DiscoveredIgAccount {
  igUserId: string;
  username: string;
  name: string;
  profilePictureUrl: string | null;
  accountType: "BUSINESS" | "CREATOR";
  followersCount: number;
  mediaCount: number;
  pageId: string;
  pageAccessToken: string;
}

export async function discoverInstagramBusinessAccount(
  userAccessToken: string
): Promise<DiscoveredIgAccount | null> {
  const pagesRes = await graphFetch<{
    data?: Array<{
      id: string;
      name: string;
      access_token: string;
      instagram_business_account?: {
        id: string;
        username?: string;
        name?: string;
        profile_picture_url?: string;
        followers_count?: number;
        media_count?: number;
      };
    }>;
  }>(
    `${GRAPH_BASE}/me/accounts?fields=id,name,access_token,instagram_business_account{id,username,name,profile_picture_url,followers_count,media_count}&access_token=${encodeURIComponent(
      userAccessToken
    )}`
  );

  const pageWithIg = pagesRes.data?.find((p) => p.instagram_business_account?.id);
  if (!pageWithIg?.instagram_business_account) return null;

  const ig = pageWithIg.instagram_business_account;
  return {
    igUserId: ig.id,
    username: ig.username || pageWithIg.name.toLowerCase().replace(/\s+/g, "_"),
    name: ig.name || pageWithIg.name,
    profilePictureUrl: ig.profile_picture_url || null,
    accountType: "BUSINESS",
    followersCount: ig.followers_count ?? 0,
    mediaCount: ig.media_count ?? 0,
    pageId: pageWithIg.id,
    pageAccessToken: pageWithIg.access_token,
  };
}

export async function fetchInstagramProfile(
  igUserId: string,
  accessToken: string
): Promise<{
  username: string;
  name: string;
  profilePictureUrl: string | null;
  followersCount: number;
  mediaCount: number;
}> {
  const res = await graphFetch<{
    username: string;
    name?: string;
    profile_picture_url?: string;
    followers_count?: number;
    media_count?: number;
  }>(
    `${GRAPH_BASE}/${encodeURIComponent(
      igUserId
    )}?fields=username,name,profile_picture_url,followers_count,media_count&access_token=${encodeURIComponent(
      accessToken
    )}`
  );
  return {
    username: res.username,
    name: res.name || res.username,
    profilePictureUrl: res.profile_picture_url || null,
    followersCount: res.followers_count ?? 0,
    mediaCount: res.media_count ?? 0,
  };
}

export async function replyToInstagramComment(
  commentId: string,
  message: string,
  accessToken: string
): Promise<{ id: string }> {
  return graphFetch<{ id: string }>(
    `${GRAPH_BASE}/${encodeURIComponent(commentId)}/replies`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, access_token: accessToken }),
    }
  );
}

export async function sendInstagramDirectMessage(params: {
  igUserId: string;
  recipientId: string;
  message: string;
  accessToken: string;
}): Promise<{ message_id: string }> {
  return graphFetch<{ message_id: string }>(
    `${GRAPH_BASE}/${encodeURIComponent(params.igUserId)}/messages`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        recipient: { id: params.recipientId },
        message: { text: params.message },
        access_token: params.accessToken,
      }),
    }
  );
}

export function isLiveMetaAvailable(): boolean {
  return getIntegrationStatus().meta.configured;
}
