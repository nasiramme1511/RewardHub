"use client";

import { useEffect, useId, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  LoaderCircle,
  Save,
  Settings2,
} from "lucide-react";

type PlatformSettings = {
  platformName: string;
  platformDescription: string;
  supportEmail: string;
  maintenanceMode: boolean;
  registrationEnabled: boolean;
  referralsEnabled: boolean;
  membershipsEnabled: boolean;
  defaultCurrency: "USD";
};

type FieldErrors = Partial<Record<keyof PlatformSettings, string[]>>;

const defaults: PlatformSettings = {
  platformName: "RewardHub",
  platformDescription: "RewardHub rewards platform.",
  supportEmail: "",
  maintenanceMode: false,
  registrationEnabled: true,
  referralsEnabled: true,
  membershipsEnabled: true,
  defaultCurrency: "USD",
};

function pickEditableSettings(
  raw: Partial<PlatformSettings> | null | undefined
): PlatformSettings {
  return {
    platformName:
      typeof raw?.platformName === "string"
        ? raw.platformName
        : defaults.platformName,
    platformDescription:
      typeof raw?.platformDescription === "string"
        ? raw.platformDescription
        : defaults.platformDescription,
    supportEmail:
      typeof raw?.supportEmail === "string"
        ? raw.supportEmail
        : defaults.supportEmail,
    maintenanceMode:
      typeof raw?.maintenanceMode === "boolean"
        ? raw.maintenanceMode
        : defaults.maintenanceMode,
    registrationEnabled:
      typeof raw?.registrationEnabled === "boolean"
        ? raw.registrationEnabled
        : defaults.registrationEnabled,
    referralsEnabled:
      typeof raw?.referralsEnabled === "boolean"
        ? raw.referralsEnabled
        : defaults.referralsEnabled,
    membershipsEnabled:
      typeof raw?.membershipsEnabled === "boolean"
        ? raw.membershipsEnabled
        : defaults.membershipsEnabled,
    defaultCurrency: "USD",
  };
}

function Toggle({
  title,
  description,
  checked,
  onChange,
  disabled,
}: {
  title: string;
  description: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  const labelId = useId();
  const descriptionId = useId();

  return (
    <div className="flex items-start justify-between gap-4 border-b border-slate-100 py-4 last:border-0">
      <div>
        <p id={labelId} className="font-medium text-slate-900">
          {title}
        </p>
        <p id={descriptionId} className="mt-1 text-sm leading-5 text-slate-500">
          {description}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={labelId}
        aria-describedby={descriptionId}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative mt-1 inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${
          checked ? "bg-blue-600" : "bg-slate-300"
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
            checked ? "translate-x-6" : "translate-x-1"
          }`}
        />
      </button>
    </div>
  );
}

export default function PlatformSettingsForm() {
  const router = useRouter();
  const [settings, setSettings] = useState<PlatformSettings>(defaults);
  const [savedMaintenanceMode, setSavedMaintenanceMode] = useState(false);
  const [confirmingMaintenance, setConfirmingMaintenance] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadSettings() {
      try {
        const response = await fetch("/api/admin/settings", {
          cache: "no-store",
        });
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Unable to load settings.");
        }

        if (!cancelled) {
          const loaded = pickEditableSettings(data.settings);
          setSettings(loaded);
          setSavedMaintenanceMode(loaded.maintenanceMode);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Unable to load settings."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadSettings();

    return () => {
      cancelled = true;
    };
  }, []);

  function update<K extends keyof PlatformSettings>(
    key: K,
    value: PlatformSettings[K]
  ) {
    setSettings((current) => ({ ...current, [key]: value }));
    setSuccess("");
    setError("");
    setFieldErrors((current) => {
      if (!(key in current)) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
    if (key === "maintenanceMode" && !value) {
      setConfirmingMaintenance(false);
    }
  }

  async function persistSettings() {
    if (saving) return;

    setSaving(true);
    setError("");
    setFieldErrors({});
    setSuccess("");

    try {
      const payload: PlatformSettings = {
        platformName: settings.platformName.trim(),
        platformDescription: settings.platformDescription.trim(),
        supportEmail: settings.supportEmail.trim(),
        maintenanceMode: settings.maintenanceMode,
        registrationEnabled: settings.registrationEnabled,
        referralsEnabled: settings.referralsEnabled,
        membershipsEnabled: settings.membershipsEnabled,
        defaultCurrency: "USD",
      };

      const response = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        if (data.details?.fieldErrors) {
          setFieldErrors(data.details.fieldErrors);
        }
        throw new Error(data.error || "Unable to save settings.");
      }

      const saved = pickEditableSettings(data.settings);
      setSettings(saved);
      setSavedMaintenanceMode(saved.maintenanceMode);
      setConfirmingMaintenance(false);
      setSuccess(data.message || "Platform settings saved successfully.");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save settings."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    const enablingMaintenance =
      !savedMaintenanceMode && settings.maintenanceMode;

    if (enablingMaintenance && !confirmingMaintenance) {
      setConfirmingMaintenance(true);
      setSuccess("");
      setError("");
      return;
    }

    await persistSettings();
  }

  if (loading) {
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-3 text-sm text-slate-500">
          <LoaderCircle className="animate-spin" size={18} />
          Loading platform settings...
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
      <div className="mb-6 flex items-center gap-3">
        <span className="rounded-lg bg-blue-50 p-3 text-blue-700">
          <Settings2 size={22} />
        </span>
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Platform configuration
          </h2>
          <p className="text-sm text-slate-500">
            Manage platform identity and operational features.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-7">
        <div>
          <h3 className="mb-4 font-semibold text-slate-900">
            Platform information
          </h3>

          <div className="space-y-4">
            <div>
              <label
                htmlFor="platformName"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Platform name
              </label>
              <input
                id="platformName"
                value={settings.platformName}
                onChange={(event) =>
                  update("platformName", event.target.value)
                }
                minLength={2}
                maxLength={80}
                required
                disabled={saving}
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50"
              />
              {fieldErrors.platformName?.[0] && (
                <p className="mt-1 text-xs text-red-600">
                  {fieldErrors.platformName[0]}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="platformDescription"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Platform description
              </label>
              <textarea
                id="platformDescription"
                value={settings.platformDescription}
                onChange={(event) =>
                  update("platformDescription", event.target.value)
                }
                minLength={5}
                maxLength={500}
                rows={3}
                required
                disabled={saving}
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50"
              />
              {fieldErrors.platformDescription?.[0] && (
                <p className="mt-1 text-xs text-red-600">
                  {fieldErrors.platformDescription[0]}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="supportEmail"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Support email
              </label>
              <input
                id="supportEmail"
                type="email"
                value={settings.supportEmail}
                onChange={(event) =>
                  update("supportEmail", event.target.value)
                }
                maxLength={254}
                placeholder="support@example.com"
                disabled={saving}
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50"
              />
              {fieldErrors.supportEmail?.[0] && (
                <p className="mt-1 text-xs text-red-600">
                  {fieldErrors.supportEmail[0]}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="defaultCurrency"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Default currency
              </label>
              <select
                id="defaultCurrency"
                value={settings.defaultCurrency}
                disabled
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-600"
              >
                <option value="USD">USD — US Dollar</option>
              </select>
              <p className="mt-1 text-xs text-slate-500">
                Other currencies will be enabled only after reward and wallet
                calculations support multi-currency processing.
              </p>
            </div>
          </div>
        </div>

        <div className="border-t border-slate-200 pt-6">
          <h3 className="mb-1 font-semibold text-slate-900">
            Platform features
          </h3>
          <p className="mb-2 text-sm text-slate-500">
            These controls govern the corresponding platform workflows across the
            application.
          </p>

          <Toggle
            title="Maintenance mode"
            description="Temporarily restrict normal user access while administrators retain access."
            checked={settings.maintenanceMode}
            onChange={(value) => update("maintenanceMode", value)}
            disabled={saving}
          />

          <Toggle
            title="New user registration"
            description="Allow or prevent visitors from creating new accounts."
            checked={settings.registrationEnabled}
            onChange={(value) => update("registrationEnabled", value)}
            disabled={saving}
          />

          <Toggle
            title="Referral system"
            description="Enable or disable new referral activity and referral reward processing."
            checked={settings.referralsEnabled}
            onChange={(value) => update("referralsEnabled", value)}
            disabled={saving}
          />

          <Toggle
            title="Membership system"
            description="Enable or disable membership creation and membership requirements."
            checked={settings.membershipsEnabled}
            onChange={(value) => update("membershipsEnabled", value)}
            disabled={saving}
          />
        </div>

        {confirmingMaintenance && (
          <div
            role="alert"
            className="rounded-xl border border-amber-300 bg-amber-50 p-4"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle
                size={20}
                className="mt-0.5 shrink-0 text-amber-600"
              />
              <div className="flex-1">
                <p className="text-sm font-semibold text-amber-900">
                  Confirm enabling maintenance mode
                </p>
                <p className="mt-1 text-sm text-amber-800">
                  Normal users will be blocked from dashboard pages, user APIs,
                  and new registrations. Administrator access and this settings
                  page remain available.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void persistSettings()}
                    className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-amber-700 disabled:opacity-60"
                  >
                    {saving ? "Saving..." : "Confirm & Enable Maintenance"}
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setConfirmingMaintenance(false)}
                    className="rounded-lg border border-amber-300 bg-white px-4 py-2 text-xs font-semibold text-amber-900 transition hover:bg-amber-100 disabled:opacity-60"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {error && (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
          >
            {error}
          </p>
        )}

        {success && (
          <p
            role="status"
            className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700"
          >
            {success}
          </p>
        )}

        <div className="flex justify-end border-t border-slate-200 pt-5">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? (
              <LoaderCircle size={17} className="animate-spin" />
            ) : (
              <Save size={17} />
            )}
            {saving ? "Saving..." : "Save settings"}
          </button>
        </div>
      </form>
    </section>
  );
}
