// Google Search Console integration — per-tenant OAuth. Owner: Sophie Chen.
//
// Each organization connects its own Google account; tokens are stored in the
// Integration table (scoped by organizationId) and refreshed transparently.

import { google } from "googleapis";
import { prisma } from "../lib/prisma.js";
import { env } from "../lib/env.js";

const SCOPES = ["https://www.googleapis.com/auth/webmasters.readonly"];

export class GscError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GscError";
  }
}

function oauthClient() {
  if (
    !env.GOOGLE_CLIENT_ID ||
    !env.GOOGLE_CLIENT_SECRET ||
    !env.GOOGLE_OAUTH_REDIRECT_URI
  ) {
    throw new GscError("Google OAuth credentials are not configured");
  }
  return new google.auth.OAuth2(
    env.GOOGLE_CLIENT_ID,
    env.GOOGLE_CLIENT_SECRET,
    env.GOOGLE_OAUTH_REDIRECT_URI,
  );
}

/** Consent URL. `state` carries the organizationId so the callback can scope. */
export function getAuthUrl(state: string): string {
  return oauthClient().generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: SCOPES,
    state,
  });
}

/** Exchanges the OAuth code and persists tokens for the tenant. */
export async function connectAccount(
  organizationId: string,
  code: string,
): Promise<void> {
  const client = oauthClient();
  const { tokens } = await client.getToken(code);
  if (!tokens.access_token) {
    throw new GscError("No access token returned by Google");
  }

  await prisma.integration.upsert({
    where: {
      organizationId_provider: {
        organizationId,
        provider: "GOOGLE_SEARCH_CONSOLE",
      },
    },
    update: {
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token ?? undefined,
      expiresAt: tokens.expiry_date ? new Date(tokens.expiry_date) : null,
    },
    create: {
      organizationId,
      provider: "GOOGLE_SEARCH_CONSOLE",
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token ?? null,
      expiresAt: tokens.expiry_date ? new Date(tokens.expiry_date) : null,
    },
  });
}

/** Builds an authorized OAuth client for a tenant, persisting refreshed tokens. */
async function authorizedClient(organizationId: string) {
  const integration = await prisma.integration.findUnique({
    where: {
      organizationId_provider: {
        organizationId,
        provider: "GOOGLE_SEARCH_CONSOLE",
      },
    },
  });
  if (!integration) {
    throw new GscError("Google Search Console is not connected for this organization");
  }

  const client = oauthClient();
  client.setCredentials({
    access_token: integration.accessToken,
    refresh_token: integration.refreshToken ?? undefined,
    expiry_date: integration.expiresAt?.getTime(),
  });

  // Persist any silently refreshed tokens.
  client.on("tokens", (tokens) => {
    void prisma.integration.update({
      where: {
        organizationId_provider: {
          organizationId,
          provider: "GOOGLE_SEARCH_CONSOLE",
        },
      },
      data: {
        accessToken: tokens.access_token ?? integration.accessToken,
        refreshToken: tokens.refresh_token ?? integration.refreshToken,
        expiresAt: tokens.expiry_date
          ? new Date(tokens.expiry_date)
          : integration.expiresAt,
      },
    });
  });

  return client;
}

export type SearchAnalyticsRow = {
  query: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
};

/** Top queries for a verified property over the last `days` days. */
export async function getSearchAnalytics(
  organizationId: string,
  siteUrl: string,
  days = 28,
): Promise<SearchAnalyticsRow[]> {
  const auth = await authorizedClient(organizationId);
  const webmasters = google.webmasters({ version: "v3", auth });

  const end = new Date();
  const startDate = new Date(end.getTime() - days * 24 * 60 * 60 * 1000);
  const fmt = (d: Date) => d.toISOString().slice(0, 10);

  const res = await webmasters.searchanalytics.query({
    siteUrl,
    requestBody: {
      startDate: fmt(startDate),
      endDate: fmt(end),
      dimensions: ["query"],
      rowLimit: 100,
    },
  });

  return (res.data.rows ?? []).map((row) => ({
    query: row.keys?.[0] ?? "",
    clicks: row.clicks ?? 0,
    impressions: row.impressions ?? 0,
    ctr: row.ctr ?? 0,
    position: row.position ?? 0,
  }));
}

/** Lists the properties (sites) the connected account can access. */
export async function listSites(organizationId: string): Promise<string[]> {
  const auth = await authorizedClient(organizationId);
  const webmasters = google.webmasters({ version: "v3", auth });
  const res = await webmasters.sites.list();
  return (res.data.siteEntry ?? []).map((s) => s.siteUrl).filter((u): u is string => !!u);
}
