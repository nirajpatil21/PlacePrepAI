"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { companies } from "@/lib/companies";
import { enableOfflineFallback, requestJson } from "@/lib/client-api";

export interface Preferences {
  userName: string;
  company: string;
  role: string;
  week: number;
}

interface PreferencesContextValue {
  preferences: Preferences;
  ready: boolean;
  demoMode: boolean;
  updatePreferences: (updates: Partial<Preferences>) => void;
}

interface StoredPreferences extends Preferences {
  selected_company?: string;
  selected_role?: string;
  roadmap_week?: number;
}

const STORAGE_KEY = "placeprep.preferences";
const defaultCompany = companies[0];
const defaults: Preferences = {
  userName: "Guest",
  company: defaultCompany.name,
  role: defaultCompany.role_types[0],
  week: 1,
};

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

function normalizePreferences(value: StoredPreferences): Preferences {
  const company = companies.find(
    (item) => item.name === (value.company ?? value.selected_company),
  ) ?? defaultCompany;
  const requestedRole = value.role ?? value.selected_role;
  const role =
    requestedRole && company.role_types.includes(requestedRole)
      ? requestedRole
      : company.role_types[0];
  return {
    userName:
      typeof value.userName === "string" && value.userName.trim()
        ? value.userName.slice(0, 80)
        : "Guest",
    company: company.name,
    role,
    week: [1, 2, 3, 4].includes(value.week ?? value.roadmap_week ?? 1)
      ? (value.week ?? value.roadmap_week ?? 1)
      : 1,
  };
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState(defaults);
  const [ready, setReady] = useState(false);
  const [demoMode, setDemoMode] = useState(false);

  useEffect(() => {
    const enableDemoMode = () => setDemoMode(true);
    window.addEventListener("placeprep:offline", enableDemoMode);
    return () => window.removeEventListener("placeprep:offline", enableDemoMode);
  }, []);

  useEffect(() => {
    let active = true;
    let cached = defaults;
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        cached = normalizePreferences(JSON.parse(saved) as StoredPreferences);
      }
    } catch (error) {
      console.error("Could not read saved preferences.", error);
    }
    setPreferences(cached);

    void (async () => {
      const response = await fetch("/api/status", { cache: "no-store" });
      if (!response.ok) {
        throw new Error(`Could not check service status (${response.status}).`);
      }
      const status = (await response.json()) as { demoMode: boolean };
      if (status.demoMode) {
        setDemoMode(true);
        enableOfflineFallback();
        return null;
      }
      return requestJson<{
        selected_company: string;
        selected_role: string;
        roadmap_week: number;
      } | null>(`/api/preferences?userName=${encodeURIComponent(cached.userName)}`);
    })()
      .then((serverPreferences) => {
        if (!active) return;
        if (!serverPreferences) return;
        setPreferences((current) =>
          normalizePreferences({
            ...current,
            selected_company: serverPreferences.selected_company,
            selected_role: serverPreferences.selected_role,
            roadmap_week: serverPreferences.roadmap_week,
          }),
        );
      })
      .catch((error: unknown) => {
        if (active) {
          console.warn(
            "Could not load server preferences; browser-saved preferences remain active.",
            error,
          );
        }
      })
      .finally(() => {
        if (active) setReady(true);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
    const timer = window.setTimeout(() => {
      void requestJson("/api/preferences", {
        method: "POST",
        body: JSON.stringify(preferences),
      })
        .catch((error: unknown) => {
          console.warn(
            "Could not sync preferences to the server; browser preferences were saved locally.",
            error,
          );
        });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [preferences, ready]);

  const updatePreferences = useCallback((updates: Partial<Preferences>) => {
    setPreferences((current) => {
      const next = { ...current, ...updates };
      const company = companies.find((item) => item.name === next.company);
      if (company && !company.role_types.includes(next.role)) {
        next.role = company.role_types[0];
      }
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({ preferences, ready, demoMode, updatePreferences }),
    [preferences, ready, demoMode, updatePreferences],
  );

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences() {
  const context = useContext(PreferencesContext);
  if (!context) {
    throw new Error("usePreferences must be used within AppProvider.");
  }
  return context;
}
