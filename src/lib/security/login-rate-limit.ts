import "server-only";

import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

const WINDOW_MS = 15 * 60 * 1000;
const PAIR_MAX_ATTEMPTS = 5;
const IP_MAX_ATTEMPTS = 30;

type RateLimitRow = {
  attempts: number;
  blockedUntil: Date | null;
};

function getSecret(): string {
  const secret = process.env.AUTH_RATE_LIMIT_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error("AUTH_RATE_LIMIT_SECRET is missing or too short.");
  }

  return secret;
}

function hashKey(purpose: string, value: string): string {
  return createHmac("sha256", getSecret())
    .update(`${purpose}\0${value}`)
    .digest("hex");
}

/**
 * Read the client IP from Vercel's forwarded headers.
 * In production, do not trust an IP supplied through an arbitrary header.
 */
export function getLoginClientIp(request: Request): string | null {
  const forwarded =
    request.headers.get("x-vercel-forwarded-for") ??
    request.headers.get("x-forwarded-for");

  if (forwarded) {
    const candidate = forwarded.split(",")[0].trim();

    if (isIP(candidate)) {
      return candidate;
    }
  }

  if (process.env.NODE_ENV !== "production") {
    return "127.0.0.1";
  }

  return null;
}

function getKeys(email: string, ip: string) {
  const normalizedEmail = email.trim().toLowerCase();

  return {
    pairKey: hashKey(
      "login-email-ip",
      JSON.stringify([normalizedEmail, ip])
    ),
    ipKey: hashKey("login-ip", ip),
  };
}

export async function getLoginRateLimitStatus(
  email: string,
  ip: string
): Promise<{ blocked: boolean; retryAfterSeconds: number }> {
  const { pairKey, ipKey } = getKeys(email, ip);

  const rows = await prisma.loginRateLimit.findMany({
    where: {
      keyHash: {
        in: [pairKey, ipKey],
      },
    },
    select: {
      blockedUntil: true,
    },
  });

  const now = Date.now();

  const retryAfterSeconds = rows.reduce((maximum, row) => {
    if (!row.blockedUntil) {
      return maximum;
    }

    const remaining = Math.ceil(
      (row.blockedUntil.getTime() - now) / 1000
    );

    return Math.max(maximum, remaining);
  }, 0);

  return {
    blocked: retryAfterSeconds > 0,
    retryAfterSeconds: Math.max(0, retryAfterSeconds),
  };
}

async function incrementBucket(
  tx: Prisma.TransactionClient,
  keyHash: string,
  maxAttempts: number,
  now: Date,
  windowStartCutoff: Date,
  blockedUntil: Date
): Promise<RateLimitRow> {
  const rows = await tx.$queryRaw<RateLimitRow[]>(Prisma.sql`
    INSERT INTO "LoginRateLimit" (
      "keyHash",
      "attempts",
      "windowStartedAt",
      "blockedUntil",
      "createdAt",
      "updatedAt"
    )
    VALUES (
      ${keyHash},
      1,
      ${now},
      NULL,
      ${now},
      ${now}
    )
    ON CONFLICT ("keyHash")
    DO UPDATE SET
      "attempts" = CASE
        WHEN "LoginRateLimit"."windowStartedAt" <= ${windowStartCutoff}
          THEN 1
        ELSE "LoginRateLimit"."attempts" + 1
      END,
      "windowStartedAt" = CASE
        WHEN "LoginRateLimit"."windowStartedAt" <= ${windowStartCutoff}
          THEN ${now}
        ELSE "LoginRateLimit"."windowStartedAt"
      END,
      "blockedUntil" = CASE
        WHEN "LoginRateLimit"."windowStartedAt" <= ${windowStartCutoff}
          THEN NULL
        WHEN "LoginRateLimit"."attempts" + 1 >= ${maxAttempts}
          THEN ${blockedUntil}
        ELSE "LoginRateLimit"."blockedUntil"
      END,
      "updatedAt" = ${now}
    RETURNING "attempts", "blockedUntil"
  `);

  if (!rows[0]) {
    throw new Error("Failed to update login rate limit.");
  }

  return rows[0];
}

export async function recordLoginFailure(
  email: string,
  ip: string
): Promise<void> {
  const { pairKey, ipKey } = getKeys(email, ip);
  const now = new Date();
  const cutoff = new Date(now.getTime() - WINDOW_MS);
  const blockedUntil = new Date(now.getTime() + WINDOW_MS);

  await prisma.$transaction(async (tx) => {
    await incrementBucket(
      tx,
      pairKey,
      PAIR_MAX_ATTEMPTS,
      now,
      cutoff,
      blockedUntil
    );

    await incrementBucket(
      tx,
      ipKey,
      IP_MAX_ATTEMPTS,
      now,
      cutoff,
      blockedUntil
    );
  });
}

export async function clearLoginPairLimit(
  email: string,
  ip: string
): Promise<void> {
  const { pairKey } = getKeys(email, ip);

  await prisma.loginRateLimit.deleteMany({
    where: {
      keyHash: pairKey,
    },
  });
}
