import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";
import { createSession } from "@/lib/session";
import { loginSchema } from "@/lib/validations/auth";
import { hasJsonContentType, hasValidOrigin } from "@/lib/security/request";
import {
  clearLoginPairLimit,
  getLoginClientIp,
  getLoginRateLimitStatus,
  recordLoginFailure,
} from "@/lib/security/login-rate-limit";

export async function POST(request: Request) {
  if (!hasValidOrigin(request)) {
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403 }
    );
  }

  if (!hasJsonContentType(request)) {
    return NextResponse.json(
      { error: "Content-Type must be application/json." },
      { status: 415 }
    );
  }

  try {
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    const validation = loginSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          error: "Invalid email or password format.",
          details: validation.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const email = validation.data.email.trim().toLowerCase();
    const { password } = validation.data;

    // Identify the client IP using trusted hosting headers.
    const clientIp = getLoginClientIp(request);

    if (!clientIp) {
      return NextResponse.json(
        {
          error: "Unable to process login right now. Please try again.",
        },
        {
          status: 503,
          headers: {
            "Cache-Control": "no-store",
          },
        }
      );
    }

    // Check both email/IP and IP-wide rate limits.
    const rateLimit = await getLoginRateLimitStatus(email, clientIp);

    if (rateLimit.blocked) {
      return NextResponse.json(
        {
          error: "Too many login attempts. Please try again later.",
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(rateLimit.retryAfterSeconds),
            "Cache-Control": "no-store",
          },
        }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email },
    });

    // Record unknown or inactive accounts using the same generic response.
    if (!user || user.status !== "ACTIVE") {
      await recordLoginFailure(email, clientIp);

      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const passwordIsValid = await verifyPassword(
      password,
      user.passwordHash
    );

    if (!passwordIsValid) {
      await recordLoginFailure(email, clientIp);

      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    // Clear only this email/IP combination after valid credentials.
    await clearLoginPairLimit(email, clientIp);

    await createSession(user.id);

    return NextResponse.json({
      message: "Login successful.",
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Login error:", error);

    return NextResponse.json(
      { error: "Unable to sign in. Please try again." },
      { status: 500 }
    );
  }
}
