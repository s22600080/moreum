import crypto from "crypto";
import { and, desc, eq } from "drizzle-orm";
import { drizzle, type MySql2Database } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import {
  InsertUser,
  moreumDevices,
  moreumShareCards,
  moreumVaults,
  users,
} from "../drizzle/schema";
import { ENV } from "./_core/env";

let _pool: mysql.Pool | null = null;
let _db: MySql2Database | null = null;

function createPool(dsn: string): mysql.Pool {
  return mysql.createPool({
    uri: dsn,
    connectionLimit: 10,
    maxIdle: 4,
    idleTimeout: 240_000,
    enableKeepAlive: true,
    keepAliveInitialDelay: 30_000,
  });
}

// Lazily create the drizzle instance with a resilient idle-safe pool.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _pool = createPool(process.env.DATABASE_URL);
      _db = drizzle(_pool) as unknown as MySql2Database;
    } catch {
      console.warn("[Database] Failed to connect");
      _db = null;
      _pool = null;
    }
  }
  return _db;
}

export async function closeDb() {
  if (_pool) {
    await _pool.end();
    _pool = null;
    _db = null;
  }
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = "admin";
      updateSet.role = "admin";
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user");
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db
    .select()
    .from(users)
    .where(eq(users.openId, openId))
    .limit(1);

  return result.length > 0 ? result[0] : undefined;
}

// --- Moreum Device Sync ---

export async function getDeviceSnapshot(deviceId: string) {
  const db = await getDb();
  if (!db) return null;
  const rows = await db
    .select()
    .from(moreumDevices)
    .where(eq(moreumDevices.deviceId, deviceId))
    .limit(1);
  return rows[0] ?? null;
}

export async function saveDeviceSnapshot(params: {
  deviceId: string;
  dataJson: string;
  recordCount: number;
  sentenceCount: number;
  nextRevision: number;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db
    .insert(moreumDevices)
    .values({
      deviceId: params.deviceId,
      revision: params.nextRevision,
      dataJson: params.dataJson,
      recordCount: params.recordCount,
      sentenceCount: params.sentenceCount,
    })
    .onDuplicateKeyUpdate({
      set: {
        revision: params.nextRevision,
        dataJson: params.dataJson,
        recordCount: params.recordCount,
        sentenceCount: params.sentenceCount,
      },
    });
}

export async function deleteDeviceSnapshot(deviceId: string) {
  const db = await getDb();
  if (!db) return false;
  await db.delete(moreumDevices).where(eq(moreumDevices.deviceId, deviceId));
  return true;
}

// --- Moreum Zero-Knowledge Transfer Vault ---

export function hashVaultToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export async function createVaultRecord(token: string, blob: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const tokenHash = hashVaultToken(token);
  const existing = await db
    .select({ tokenHash: moreumVaults.tokenHash })
    .from(moreumVaults)
    .where(eq(moreumVaults.tokenHash, tokenHash))
    .limit(1);
  if (existing.length > 0) {
    return { status: "exists" as const };
  }
  await db.insert(moreumVaults).values({
    tokenHash,
    blob,
    revision: 1,
  });
  return { status: "created" as const, revision: 1 };
}

export async function getVaultRecord(token: string) {
  const db = await getDb();
  if (!db) return null;
  const tokenHash = hashVaultToken(token);
  const rows = await db
    .select()
    .from(moreumVaults)
    .where(eq(moreumVaults.tokenHash, tokenHash))
    .limit(1);
  return rows[0] ?? null;
}

export async function updateVaultRecord(
  token: string,
  blob: string,
  baseRevision: number,
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const tokenHash = hashVaultToken(token);
  const existing = await getVaultRecord(token);
  if (!existing) return { status: "not_found" as const };
  if (existing.revision !== baseRevision) {
    return {
      status: "conflict" as const,
      revision: existing.revision,
      blob: existing.blob,
    };
  }
  const nextRevision = baseRevision + 1;
  const [result] = await db
    .update(moreumVaults)
    .set({ blob, revision: nextRevision })
    .where(
      and(
        eq(moreumVaults.tokenHash, tokenHash),
        eq(moreumVaults.revision, baseRevision),
      ),
    );
  const affected =
    typeof result === "object" && result && "affectedRows" in result
      ? Number(result.affectedRows)
      : 1;
  if (affected === 0) {
    const latest = await getVaultRecord(token);
    return {
      status: "conflict" as const,
      revision: latest?.revision ?? nextRevision,
      blob: latest?.blob ?? blob,
    };
  }
  return { status: "ok" as const, revision: nextRevision };
}

export async function deleteVaultRecord(token: string) {
  const db = await getDb();
  if (!db) return false;
  const tokenHash = hashVaultToken(token);
  await db.delete(moreumVaults).where(eq(moreumVaults.tokenHash, tokenHash));
  return true;
}

// --- Moreum Share Cards ---

const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function generateShareCode(): string {
  const bytes = crypto.randomBytes(8);
  return Array.from(bytes, (b) => CODE_CHARS[b % CODE_CHARS.length]).join("");
}

export async function createShareCardRecord(params: {
  deviceId: string;
  title: string;
  theme: string;
  sectionsJson: string;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const shareCode = generateShareCode();
  const createdAtMs = Date.now();
  await db.insert(moreumShareCards).values({
    shareCode,
    deviceId: params.deviceId,
    title: params.title,
    theme: params.theme,
    sectionsJson: params.sectionsJson,
    createdAtMs,
  });
  return { shareCode, createdAtMs };
}

export async function getShareCardByCode(shareCode: string) {
  const db = await getDb();
  if (!db) return null;
  const normalized = shareCode.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const rows = await db
    .select()
    .from(moreumShareCards)
    .where(eq(moreumShareCards.shareCode, normalized))
    .limit(1);
  return rows[0] ?? null;
}

export async function listShareCardsByDevice(deviceId: string) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(moreumShareCards)
    .where(eq(moreumShareCards.deviceId, deviceId))
    .orderBy(desc(moreumShareCards.createdAtMs))
    .limit(20);
}

export async function deleteShareCardByCode(shareCode: string, deviceId: string) {
  const db = await getDb();
  if (!db) return false;
  await db
    .delete(moreumShareCards)
    .where(
      and(
        eq(moreumShareCards.shareCode, shareCode),
        eq(moreumShareCards.deviceId, deviceId),
      ),
    );
  return true;
}
