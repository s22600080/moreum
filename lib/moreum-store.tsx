import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Platform } from "react-native";

import { trpc } from "@/lib/trpc";
import {
  cleanVaultKey,
  deriveVaultToken,
  emptyMoreumData,
  generateVaultKey,
  makeStamp,
  mergeMoreumData,
  normalizeMoreumData,
  openVaultData,
  removeHistoryItem,
  restoreHistoryItem,
  sealVaultData,
  STORY_PROMPTS,
  type DraftState,
  type HistoryItem,
  type LogEntry,
  type MoreumData,
  type PicEntry,
} from "@/shared/moreum";

const STORAGE_KEY = "moreum-self-v2";
const DRAFT_KEY = "moreum-draft-v2";
const DEVICE_ID_KEY = "moreum-device-id-v1";
const VAULT_KEY_STORAGE = "moreum-vault-key-v2";
const THEME_PREF_KEY = "moreum-theme-pref-v1";

export type SyncStatus = "idle" | "syncing" | "synced" | "offline";
export type ThemePreference = "system" | "light" | "dark";

interface MoreumContextValue {
  ready: boolean;
  deviceId: string;
  data: MoreumData;
  draft: DraftState | null;
  syncStatus: SyncStatus;
  lastSyncedAt: number | null;
  vaultKey: string | null;
  themePref: ThemePreference;
  setThemePref: (pref: ThemePreference) => void;
  saveLogEntry: (entry: Omit<LogEntry, "id" | "at" | "d" | "obs"> & { d?: string }) => LogEntry;
  updateLatestLogContext: (key: "who" | "busy", value: string) => void;
  saveNowEntry: (values: string[]) => void;
  savePicRound: (entries: PicEntry[]) => void;
  saveSelfCheck: (value: string) => void;
  setNoted: (id: string, mark: string) => void;
  markSeenQuestion: (q: string) => void;
  markOddQuestion: (q: string) => void;
  unmarkOddQuestion: (q: string) => void;
  deleteHistoryItem: (item: HistoryItem) => void;
  undoDeleteHistoryItem: (item: HistoryItem) => void;
  mergeBackup: (incoming: MoreumData) => void;
  wipeAll: () => Promise<void>;
  saveDraft: (draft: DraftState) => void;
  clearDraft: () => void;
  commitDraft: () => void;
  syncNow: () => Promise<boolean>;
  enableNewVault: () => Promise<{ ok: boolean; key?: string; error?: string }>;
  connectVaultWithKey: (rawKey: string) => Promise<{ ok: boolean; error?: string }>;
  disableVault: () => Promise<{ ok: boolean; error?: string }>;
}

const MoreumContext = createContext<MoreumContextValue | null>(null);

async function readSecret(key: string): Promise<string | null> {
  try {
    if (Platform.OS === "web") {
      return await AsyncStorage.getItem(key);
    }
    return await SecureStore.getItemAsync(key);
  } catch {
    return AsyncStorage.getItem(key).catch(() => null);
  }
}

async function writeSecret(key: string, value: string): Promise<void> {
  try {
    if (Platform.OS === "web") {
      await AsyncStorage.setItem(key, value);
    } else {
      await SecureStore.setItemAsync(key, value);
    }
  } catch {
    await AsyncStorage.setItem(key, value).catch(() => {});
  }
}

async function removeSecret(key: string): Promise<void> {
  try {
    if (Platform.OS === "web") {
      await AsyncStorage.removeItem(key);
    } else {
      await SecureStore.deleteItemAsync(key);
    }
  } catch {
    await AsyncStorage.removeItem(key).catch(() => {});
  }
}

function createRandomDeviceId(): string {
  const part = () => Math.random().toString(36).slice(2, 10);
  return `mrm_${Date.now().toString(36)}_${part()}${part()}`;
}

export function MoreumStoreProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [ready, setReady] = useState(false);
  const [deviceId, setDeviceId] = useState("");
  const [data, setData] = useState<MoreumData>(() => emptyMoreumData());
  const [draft, setDraft] = useState<DraftState | null>(null);
  const [vaultKey, setVaultKey] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("idle");
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [themePref, setThemePrefState] = useState<ThemePreference>("system");

  const dataRef = useRef<MoreumData>(data);
  const deviceIdRef = useRef<string>(deviceId);
  const vaultKeyRef = useRef<string | null>(vaultKey);
  const vaultRevRef = useRef<number>(0);
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  dataRef.current = data;
  deviceIdRef.current = deviceId;
  vaultKeyRef.current = vaultKey;

  const utils = trpc.useUtils();
  const deviceSyncMut = trpc.moreum.device.sync.useMutation();
  const deviceWipeMut = trpc.moreum.device.wipe.useMutation();
  const vaultCreateMut = trpc.moreum.vault.create.useMutation();
  const vaultUpdateMut = trpc.moreum.vault.update.useMutation();
  const vaultDeleteMut = trpc.moreum.vault.delete.useMutation();

  const persistLocal = useCallback((next: MoreumData) => {
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  const pushToBackend = useCallback(
    async (targetData: MoreumData, currentDeviceId: string): Promise<boolean> => {
      if (!currentDeviceId) return false;
      setSyncStatus("syncing");
      try {
        const { sync: _s, ...payload } = targetData;
        const res = await deviceSyncMut.mutateAsync({
          deviceId: currentDeviceId,
          data: payload,
        });

        // Also push encrypted vault if transfer-key sync is active
        const activeKey = vaultKeyRef.current;
        if (activeKey && targetData.sync) {
          const token = deriveVaultToken(activeKey);
          let currentPayload = normalizeMoreumData(res.data);
          for (let attempt = 0; attempt < 3; attempt++) {
            const { sync: _drop, ...cleanForVault } = currentPayload;
            const blob = sealVaultData(activeKey, cleanForVault);
            const baseRev = Math.max(1, vaultRevRef.current);
            const vRes = await vaultUpdateMut.mutateAsync({
              token,
              blob,
              baseRevision: baseRev,
            });
            if (vRes.status === "ok") {
              vaultRevRef.current = vRes.revision;
              break;
            }
            if (vRes.status === "conflict") {
              try {
                const remoteData = openVaultData<MoreumData>(activeKey, vRes.blob);
                currentPayload = mergeMoreumData(currentPayload, remoteData);
                vaultRevRef.current = vRes.revision;
                const mergedWithSync = { ...currentPayload, sync: true };
                dataRef.current = mergedWithSync;
                setData(mergedWithSync);
                persistLocal(mergedWithSync);
              } catch {
                break;
              }
            } else {
              break;
            }
          }
        }

        setSyncStatus("synced");
        setLastSyncedAt(Date.now());
        return true;
      } catch {
        setSyncStatus("offline");
        return false;
      }
    },
    [deviceSyncMut, persistLocal, vaultUpdateMut],
  );

  const scheduleSync = useCallback(
    (next: MoreumData) => {
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
      syncTimerRef.current = setTimeout(() => {
        if (deviceIdRef.current) {
          void pushToBackend(next, deviceIdRef.current);
        }
      }, 900);
    },
    [pushToBackend],
  );

  const commitData = useCallback(
    (updater: (prev: MoreumData) => MoreumData) => {
      const next = normalizeMoreumData(updater(dataRef.current));
      dataRef.current = next;
      setData(next);
      persistLocal(next);
      scheduleSync(next);
      return next;
    },
    [persistLocal, scheduleSync],
  );

  // Initial load from AsyncStorage + silent merge from backend MySQL
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [rawStore, rawDraft, savedDeviceId, savedVaultKey, savedTheme] =
          await Promise.all([
            AsyncStorage.getItem(STORAGE_KEY),
            AsyncStorage.getItem(DRAFT_KEY),
            AsyncStorage.getItem(DEVICE_ID_KEY),
            readSecret(VAULT_KEY_STORAGE),
            AsyncStorage.getItem(THEME_PREF_KEY),
          ]);

        let devId = savedDeviceId;
        if (!devId) {
          devId = createRandomDeviceId();
          await AsyncStorage.setItem(DEVICE_ID_KEY, devId);
        }

        let localData = emptyMoreumData();
        if (rawStore) {
          try {
            localData = normalizeMoreumData(JSON.parse(rawStore));
          } catch {
            localData = emptyMoreumData();
          }
        }

        let localDraft: DraftState | null = null;
        if (rawDraft) {
          try {
            const parsed = JSON.parse(rawDraft);
            if (parsed && typeof parsed.kind === "string" && Number.isFinite(parsed.at)) {
              localDraft = parsed as DraftState;
            }
          } catch {
            localDraft = null;
          }
        }

        if (!alive) return;
        setDeviceId(devId);
        deviceIdRef.current = devId;
        setData(localData);
        dataRef.current = localData;
        setDraft(localDraft);
        if (savedVaultKey) {
          setVaultKey(savedVaultKey);
          vaultKeyRef.current = savedVaultKey;
        }
        if (
          savedTheme === "light" ||
          savedTheme === "dark" ||
          savedTheme === "system"
        ) {
          setThemePrefState(savedTheme);
        }
        setReady(true);

        // Background pull from MySQL device snapshot & optional vault
        try {
          let merged = localData;
          const pulled = await utils.moreum.device.pull.fetch({
            deviceId: devId,
          });
          if (pulled.found) {
            merged = mergeMoreumData(merged, pulled.data);
          }
          if (savedVaultKey && merged.sync) {
            const token = deriveVaultToken(savedVaultKey);
            const vGot = await utils.moreum.vault.get.fetch({ token });
            if (vGot.found) {
              vaultRevRef.current = vGot.revision;
              const opened = openVaultData<MoreumData>(savedVaultKey, vGot.blob);
              merged = { ...mergeMoreumData(merged, opened), sync: true };
            }
          }
          if (!alive) return;
          dataRef.current = merged;
          setData(merged);
          persistLocal(merged);
          setSyncStatus("synced");
          setLastSyncedAt(Date.now());
        } catch {
          if (alive) setSyncStatus("offline");
        }
      } catch {
        if (alive) setReady(true);
      }
    })();

    return () => {
      alive = false;
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    };
  }, [persistLocal, utils.moreum.device.pull, utils.moreum.vault.get]);

  const setThemePref = useCallback((pref: ThemePreference) => {
    setThemePrefState(pref);
    AsyncStorage.setItem(THEME_PREF_KEY, pref).catch(() => {});
  }, []);

  const clearDraft = useCallback(() => {
    setDraft(null);
    AsyncStorage.removeItem(DRAFT_KEY).catch(() => {});
  }, []);

  const saveDraft = useCallback((nextDraft: DraftState) => {
    const stamped = { ...nextDraft, at: Date.now() };
    setDraft(stamped);
    AsyncStorage.setItem(DRAFT_KEY, JSON.stringify(stamped)).catch(() => {});
  }, []);

  const commitDraft = useCallback(() => {
    setDraft((prev) => {
      if (!prev) return null;
      AsyncStorage.removeItem(DRAFT_KEY).catch(() => {});
      const head = {
        id: `${prev.at}-${Math.random().toString(36).slice(2, 7)}`,
        at: prev.at,
        d: new Date(prev.at).toLocaleDateString("ko-KR"),
        obs: [],
      };
      if (prev.kind === "q") {
        const answers = [...prev.ans];
        if (prev.text && prev.text.trim() && prev.steps[prev.n]) {
          answers.push({ q: prev.steps[prev.n].q, a: prev.text.trim() });
        }
        if (answers.length) {
          commitData((cur) => ({
            ...cur,
            log: [{ ...head, kind: prev.mode, ans: answers }, ...cur.log],
          }));
        }
      } else if (prev.kind === "s") {
        if (prev.vals.some((v) => v.trim())) {
          commitData((cur) => ({
            ...cur,
            log: [
              {
                ...head,
                story: true,
                kind: "story",
                ans: STORY_PROMPTS.map(([q], i) => ({
                  q,
                  a: prev.vals[i]?.trim() || "모름",
                })),
              },
              ...cur.log,
            ],
          }));
        }
      } else if (prev.kind === "p" && prev.got.length) {
        commitData((cur) => ({ ...cur, pics: [...prev.got, ...cur.pics] }));
      } else if (prev.kind === "n" && prev.got.length) {
        commitData((cur) => ({
          ...cur,
          now: [{ t: new Date(prev.at).toISOString(), v: prev.got }, ...cur.now],
        }));
      }
      return null;
    });
  }, [commitData]);

  const saveLogEntry = useCallback(
    (entry: Omit<LogEntry, "id" | "at" | "d" | "obs"> & { d?: string }) => {
      clearDraft();
      const created: LogEntry = {
        ...makeStamp(),
        d: entry.d || new Date().toLocaleDateString("ko-KR"),
        ans: entry.ans,
        obs: [],
        ...(entry.story ? { story: true } : {}),
        ...(entry.ctx ? { ctx: entry.ctx } : {}),
        ...(entry.kind ? { kind: entry.kind } : {}),
      };
      commitData((cur) => ({ ...cur, log: [created, ...cur.log] }));
      return created;
    },
    [clearDraft, commitData],
  );

  const updateLatestLogContext = useCallback(
    (key: "who" | "busy", value: string) => {
      commitData((cur) => {
        if (!cur.log.length) return cur;
        const first = { ...cur.log[0] };
        const ctx = { ...(first.ctx || {}) };
        if (ctx[key] === value) {
          delete ctx[key];
        } else {
          ctx[key] = value;
        }
        first.ctx = Object.keys(ctx).length ? ctx : undefined;
        first.u = Date.now();
        return { ...cur, log: [first, ...cur.log.slice(1)] };
      });
    },
    [commitData],
  );

  const saveNowEntry = useCallback(
    (values: string[]) => {
      clearDraft();
      if (!values.length) return;
      commitData((cur) => ({
        ...cur,
        now: [{ t: new Date().toISOString(), v: values }, ...cur.now],
      }));
    },
    [clearDraft, commitData],
  );

  const savePicRound = useCallback(
    (entries: PicEntry[]) => {
      clearDraft();
      if (!entries.length) return;
      commitData((cur) => ({
        ...cur,
        pics: [...entries, ...cur.pics],
      }));
    },
    [clearDraft, commitData],
  );

  const saveSelfCheck = useCallback(
    (value: string) => {
      const day = new Date().toLocaleDateString("ko-KR");
      commitData((cur) => ({
        ...cur,
        self: [
          { t: Date.now(), d: day, v: value },
          ...cur.self.filter((x) => x.d !== day),
        ],
      }));
    },
    [commitData],
  );

  const setNoted = useCallback(
    (id: string, mark: string) => {
      commitData((cur) => ({
        ...cur,
        noted: { ...cur.noted, [id]: mark },
      }));
    },
    [commitData],
  );

  const markSeenQuestion = useCallback(
    (q: string) => {
      commitData((cur) => ({
        ...cur,
        seen: [q, ...cur.seen.filter((x) => x !== q)],
      }));
    },
    [commitData],
  );

  const markOddQuestion = useCallback(
    (q: string) => {
      commitData((cur) => ({
        ...cur,
        odd: [...new Set([...cur.odd, q])],
      }));
    },
    [commitData],
  );

  const unmarkOddQuestion = useCallback(
    (q: string) => {
      commitData((cur) => ({
        ...cur,
        odd: cur.odd.filter((item) => item !== q),
      }));
    },
    [commitData],
  );

  const deleteHistoryItem = useCallback(
    (item: HistoryItem) => {
      commitData((cur) => removeHistoryItem(cur, item));
    },
    [commitData],
  );

  const undoDeleteHistoryItem = useCallback(
    (item: HistoryItem) => {
      commitData((cur) => restoreHistoryItem(cur, item));
    },
    [commitData],
  );

  const mergeBackup = useCallback(
    (incoming: MoreumData) => {
      commitData((cur) =>
        mergeMoreumData({ ...cur, gone: [] }, { ...incoming, gone: [] }),
      );
    },
    [commitData],
  );

  const wipeAll = useCallback(async () => {
    clearDraft();
    const activeKey = vaultKeyRef.current;
    if (activeKey) {
      try {
        await vaultDeleteMut.mutateAsync({ token: deriveVaultToken(activeKey) });
      } catch {
        // Ignore if already absent
      }
      await removeSecret(VAULT_KEY_STORAGE);
      setVaultKey(null);
      vaultKeyRef.current = null;
      vaultRevRef.current = 0;
    }
    if (deviceIdRef.current) {
      try {
        await deviceWipeMut.mutateAsync({ deviceId: deviceIdRef.current });
      } catch {
        // Ignore offline wipe
      }
    }
    const blank = emptyMoreumData();
    dataRef.current = blank;
    setData(blank);
    persistLocal(blank);
    setSyncStatus("synced");
  }, [clearDraft, deviceWipeMut, persistLocal, vaultDeleteMut]);

  const syncNow = useCallback(async () => {
    return pushToBackend(dataRef.current, deviceIdRef.current);
  }, [pushToBackend]);

  const enableNewVault = useCallback(async () => {
    const newKey = generateVaultKey();
    const token = deriveVaultToken(newKey);
    const { sync: _s, ...payload } = dataRef.current;
    const blob = sealVaultData(newKey, payload);
    try {
      const res = await vaultCreateMut.mutateAsync({ token, blob });
      vaultRevRef.current = res.revision;
      await writeSecret(VAULT_KEY_STORAGE, newKey);
      setVaultKey(newKey);
      vaultKeyRef.current = newKey;
      commitData((cur) => ({ ...cur, sync: true }));
      return { ok: true, key: newKey };
    } catch {
      return {
        ok: false,
        error: "보관함을 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.",
      };
    }
  }, [commitData, vaultCreateMut]);

  const connectVaultWithKey = useCallback(
    async (rawKey: string) => {
      const key = cleanVaultKey(rawKey);
      if (key.length !== 28) {
        return {
          ok: false,
          error: "열쇠는 28글자예요. 하이픈(-) 빼고 다시 확인해 주세요.",
        };
      }
      const token = deriveVaultToken(key);
      try {
        const res = await utils.moreum.vault.get.fetch({ token });
        if (!res.found) {
          return { ok: false, error: "그 열쇠로 저장된 기록이 없어요." };
        }
        const remote = openVaultData<MoreumData>(key, res.blob);
        vaultRevRef.current = res.revision;
        await writeSecret(VAULT_KEY_STORAGE, key);
        setVaultKey(key);
        vaultKeyRef.current = key;
        commitData((cur) => ({ ...mergeMoreumData(cur, remote), sync: true }));
        return { ok: true };
      } catch (e) {
        return {
          ok: false,
          error:
            e instanceof Error
              ? e.message
              : "이어보지 못했어요. 잠시 뒤 다시 해주세요.",
        };
      }
    },
    [commitData, utils.moreum.vault.get],
  );

  const disableVault = useCallback(async () => {
    const activeKey = vaultKeyRef.current;
    if (!activeKey) return { ok: true };
    try {
      await vaultDeleteMut.mutateAsync({ token: deriveVaultToken(activeKey) });
      await removeSecret(VAULT_KEY_STORAGE);
      setVaultKey(null);
      vaultKeyRef.current = null;
      vaultRevRef.current = 0;
      commitData((cur) => {
        const { sync: _s, ...rest } = cur;
        return rest;
      });
      return { ok: true };
    } catch {
      return {
        ok: false,
        error: "서버 보관함을 지우지 못했어요. 잠시 뒤 다시 해주세요.",
      };
    }
  }, [commitData, vaultDeleteMut]);

  const value = useMemo<MoreumContextValue>(
    () => ({
      ready,
      deviceId,
      data,
      draft,
      syncStatus,
      lastSyncedAt,
      vaultKey,
      themePref,
      setThemePref,
      saveLogEntry,
      updateLatestLogContext,
      saveNowEntry,
      savePicRound,
      saveSelfCheck,
      setNoted,
      markSeenQuestion,
      markOddQuestion,
      unmarkOddQuestion,
      deleteHistoryItem,
      undoDeleteHistoryItem,
      mergeBackup,
      wipeAll,
      saveDraft,
      clearDraft,
      commitDraft,
      syncNow,
      enableNewVault,
      connectVaultWithKey,
      disableVault,
    }),
    [
      ready,
      deviceId,
      data,
      draft,
      syncStatus,
      lastSyncedAt,
      vaultKey,
      themePref,
      setThemePref,
      saveLogEntry,
      updateLatestLogContext,
      saveNowEntry,
      savePicRound,
      saveSelfCheck,
      setNoted,
      markSeenQuestion,
      markOddQuestion,
      unmarkOddQuestion,
      deleteHistoryItem,
      undoDeleteHistoryItem,
      mergeBackup,
      wipeAll,
      saveDraft,
      clearDraft,
      commitDraft,
      syncNow,
      enableNewVault,
      connectVaultWithKey,
      disableVault,
    ],
  );

  return (
    <MoreumContext.Provider value={value}>{children}</MoreumContext.Provider>
  );
}

export function useMoreum(): MoreumContextValue {
  const ctx = useContext(MoreumContext);
  if (!ctx) throw new Error("useMoreum must be used inside MoreumStoreProvider");
  return ctx;
}
