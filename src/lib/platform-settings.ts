import "server-only";

import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";

export const DEFAULT_PLATFORM_SETTINGS = {
  id: "default",
  platformName: "RewardHub",
  platformDescription: "RewardHub rewards platform.",
  supportEmail: "",
  maintenanceMode: false,
  registrationEnabled: true,
  referralsEnabled: true,
  membershipsEnabled: true,
  defaultCurrency: "USD",
} as const;

export type PlatformSettingsRecord = {
  id: string;
  platformName: string;
  platformDescription: string;
  supportEmail: string;
  maintenanceMode: boolean;
  registrationEnabled: boolean;
  referralsEnabled: boolean;
  membershipsEnabled: boolean;
  defaultCurrency: string;
  createdAt: Date;
  updatedAt: Date;
};

export type PublicPlatformSettings = {
  platformName: string;
  platformDescription: string;
  supportEmail: string;
  maintenanceMode: boolean;
  registrationEnabled: boolean;
  referralsEnabled: boolean;
  membershipsEnabled: boolean;
  defaultCurrency: string;
};

function withDefaults(
  settings: PlatformSettingsRecord | null
): PlatformSettingsRecord {
  return (
    settings ?? {
      ...DEFAULT_PLATFORM_SETTINGS,
      createdAt: new Date(0),
      updatedAt: new Date(0),
    }
  );
}

export async function getPlatformSettings(): Promise<PlatformSettingsRecord> {
  const settings = await prisma.platformSetting.findUnique({
    where: { id: "default" },
  });

  return withDefaults(settings);
}

export async function getPlatformSettingsFromTx(
  tx: Prisma.TransactionClient
): Promise<PlatformSettingsRecord> {
  const settings = await tx.platformSetting.findUnique({
    where: { id: "default" },
  });

  return withDefaults(settings);
}

export async function ensurePlatformSettings(): Promise<PlatformSettingsRecord> {
  return prisma.platformSetting.upsert({
    where: { id: "default" },
    create: { id: "default" },
    update: {},
  });
}

export function toPublicPlatformSettings(
  settings: Pick<
    PlatformSettingsRecord,
    | "platformName"
    | "platformDescription"
    | "supportEmail"
    | "maintenanceMode"
    | "registrationEnabled"
    | "referralsEnabled"
    | "membershipsEnabled"
    | "defaultCurrency"
  >
): PublicPlatformSettings {
  return {
    platformName: settings.platformName,
    platformDescription: settings.platformDescription,
    supportEmail: settings.supportEmail,
    maintenanceMode: settings.maintenanceMode,
    registrationEnabled: settings.registrationEnabled,
    referralsEnabled: settings.referralsEnabled,
    membershipsEnabled: settings.membershipsEnabled,
    defaultCurrency: settings.defaultCurrency,
  };
}

export function maintenanceApiResponse(
  settings?: Pick<PlatformSettingsRecord, "platformName">
) {
  const name = settings?.platformName || DEFAULT_PLATFORM_SETTINGS.platformName;

  return NextResponse.json(
    {
      success: false,
      error: `${name} is temporarily unavailable due to scheduled maintenance. Please try again later.`,
      message: `${name} is temporarily unavailable due to scheduled maintenance. Please try again later.`,
      maintenanceMode: true,
    },
    {
      status: 503,
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}

export async function checkUserMaintenance(role?: string) {
  if (role === "ADMIN") {
    return null;
  }

  const settings = await getPlatformSettings();

  if (settings.maintenanceMode) {
    return maintenanceApiResponse(settings);
  }

  return null;
}
