import {
  bigint,
  int,
  longtext,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * Anonymous device sync snapshots so every mobile installation persists real state
 * to MySQL immediately without requiring sign-up, honoring Moreum's low-friction ethos.
 */
export const moreumDevices = mysqlTable("moreum_devices", {
  deviceId: varchar("deviceId", { length: 64 }).primaryKey(),
  revision: int("revision").default(1).notNull(),
  dataJson: longtext("dataJson").notNull(),
  recordCount: int("recordCount").default(0).notNull(),
  sentenceCount: int("sentenceCount").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type MoreumDevice = typeof moreumDevices.$inferSelect;

/**
 * 28-char transfer-key vault for multi-device '이어보기' (faithful evolution of server/db.py).
 * The server only stores the SHA-256 hash of the key and the client-packed payload + optimistic rev.
 */
export const moreumVaults = mysqlTable("moreum_vaults", {
  tokenHash: varchar("tokenHash", { length: 64 }).primaryKey(),
  blob: longtext("blob").notNull(),
  revision: int("revision").default(1).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type MoreumVault = typeof moreumVaults.$inferSelect;

/**
 * Saved "나 설명서 공유 카드" snapshots that users can share via a short code or text.
 */
export const moreumShareCards = mysqlTable("moreum_share_cards", {
  id: int("id").autoincrement().primaryKey(),
  shareCode: varchar("shareCode", { length: 16 }).notNull().unique(),
  deviceId: varchar("deviceId", { length: 64 }).notNull(),
  title: varchar("title", { length: 120 }).notNull(),
  theme: varchar("theme", { length: 32 }).default("hanji").notNull(),
  sectionsJson: longtext("sectionsJson").notNull(),
  createdAtMs: bigint("createdAtMs", { mode: "number" }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type MoreumShareCard = typeof moreumShareCards.$inferSelect;
