import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
  buildHistoryItems,
  countAboutLines,
  emptyMoreumData,
  mergeMoreumData,
  normalizeMoreumData,
} from "../shared/moreum";
import {
  getSessionCookieName,
  getSessionCookieOptions,
} from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import * as db from "./db";

const deviceIdSchema = z
  .string()
  .min(8)
  .max(64)
  .regex(/^[a-zA-Z0-9_-]+$/);

const tokenSchema = z
  .string()
  .length(64)
  .regex(/^[0-9a-f]{64}$/);

const blobSchema = z.string().min(12).max(3_000_000);

const shareSectionSchema = z.object({
  name: z.string().min(1).max(60),
  lines: z.array(z.string().min(1).max(300)).min(1).max(20),
});

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(getSessionCookieName(ctx.req), {
        ...cookieOptions,
        maxAge: -1,
      });
      return {
        success: true,
      } as const;
    }),
  }),

  moreum: router({
    device: router({
      pull: publicProcedure
        .input(z.object({ deviceId: deviceIdSchema }))
        .query(async ({ input }) => {
          const row = await db.getDeviceSnapshot(input.deviceId);
          if (!row) {
            return {
              found: false as const,
              revision: 0,
              data: emptyMoreumData(),
            };
          }
          let parsed: unknown = {};
          try {
            parsed = JSON.parse(row.dataJson);
          } catch {
            parsed = {};
          }
          return {
            found: true as const,
            revision: row.revision,
            data: normalizeMoreumData(parsed),
            updatedAt: row.updatedAt.toISOString(),
          };
        }),

      sync: publicProcedure
        .input(
          z.object({
            deviceId: deviceIdSchema,
            data: z.unknown(),
          }),
        )
        .mutation(async ({ input }) => {
          const incoming = normalizeMoreumData(input.data);
          const existing = await db.getDeviceSnapshot(input.deviceId);
          let merged = incoming;
          let nextRevision = 1;

          if (existing) {
            try {
              const prev = JSON.parse(existing.dataJson);
              merged = mergeMoreumData(incoming, prev);
            } catch {
              merged = incoming;
            }
            nextRevision = existing.revision + 1;
          }

          const recordCount = buildHistoryItems(merged).length;
          const sentenceCount = countAboutLines(merged);

          await db.saveDeviceSnapshot({
            deviceId: input.deviceId,
            dataJson: JSON.stringify(merged),
            recordCount,
            sentenceCount,
            nextRevision,
          });

          return {
            ok: true as const,
            revision: nextRevision,
            recordCount,
            sentenceCount,
            data: merged,
          };
        }),

      wipe: publicProcedure
        .input(z.object({ deviceId: deviceIdSchema }))
        .mutation(async ({ input }) => {
          await db.deleteDeviceSnapshot(input.deviceId);
          return { ok: true as const };
        }),
    }),

    vault: router({
      create: publicProcedure
        .input(z.object({ token: tokenSchema, blob: blobSchema }))
        .mutation(async ({ input }) => {
          const res = await db.createVaultRecord(input.token, input.blob);
          if (res.status === "exists") {
            throw new TRPCError({
              code: "CONFLICT",
              message: "이미 있는 보관함이에요.",
            });
          }
          return { revision: res.revision };
        }),

      get: publicProcedure
        .input(z.object({ token: tokenSchema }))
        .query(async ({ input }) => {
          const row = await db.getVaultRecord(input.token);
          if (!row) {
            return { found: false as const };
          }
          return {
            found: true as const,
            blob: row.blob,
            revision: row.revision,
            updatedAt: row.updatedAt.toISOString(),
          };
        }),

      update: publicProcedure
        .input(
          z.object({
            token: tokenSchema,
            blob: blobSchema,
            baseRevision: z.number().int().min(1),
          }),
        )
        .mutation(async ({ input }) => {
          const res = await db.updateVaultRecord(
            input.token,
            input.blob,
            input.baseRevision,
          );
          if (res.status === "not_found") {
            return { status: "not_found" as const };
          }
          if (res.status === "conflict") {
            return {
              status: "conflict" as const,
              revision: res.revision,
              blob: res.blob,
            };
          }
          return { status: "ok" as const, revision: res.revision };
        }),

      delete: publicProcedure
        .input(z.object({ token: tokenSchema }))
        .mutation(async ({ input }) => {
          await db.deleteVaultRecord(input.token);
          return { ok: true as const };
        }),
    }),

    shareCard: router({
      create: publicProcedure
        .input(
          z.object({
            deviceId: deviceIdSchema,
            title: z.string().min(1).max(120),
            theme: z.enum(["hanji", "plum", "forest", "sunset"]),
            sections: z.array(shareSectionSchema).min(1).max(5),
          }),
        )
        .mutation(async ({ input }) => {
          const saved = await db.createShareCardRecord({
            deviceId: input.deviceId,
            title: input.title,
            theme: input.theme,
            sectionsJson: JSON.stringify(input.sections),
          });
          return {
            shareCode: saved.shareCode,
            createdAtMs: saved.createdAtMs,
          };
        }),

      getByCode: publicProcedure
        .input(z.object({ shareCode: z.string().min(4).max(20) }))
        .query(async ({ input }) => {
          const row = await db.getShareCardByCode(input.shareCode);
          if (!row) return { found: false as const };
          let sections: Array<{ name: string; lines: string[] }> = [];
          try {
            sections = JSON.parse(row.sectionsJson);
          } catch {
            sections = [];
          }
          return {
            found: true as const,
            card: {
              shareCode: row.shareCode,
              title: row.title,
              theme: row.theme as "hanji" | "plum" | "forest" | "sunset",
              sections,
              createdAtMs: row.createdAtMs,
            },
          };
        }),

      list: publicProcedure
        .input(z.object({ deviceId: deviceIdSchema }))
        .query(async ({ input }) => {
          const rows = await db.listShareCardsByDevice(input.deviceId);
          return rows.map((row) => {
            let sections: Array<{ name: string; lines: string[] }> = [];
            try {
              sections = JSON.parse(row.sectionsJson);
            } catch {
              sections = [];
            }
            return {
              shareCode: row.shareCode,
              title: row.title,
              theme: row.theme as "hanji" | "plum" | "forest" | "sunset",
              sections,
              createdAtMs: row.createdAtMs,
            };
          });
        }),

      delete: publicProcedure
        .input(
          z.object({
            deviceId: deviceIdSchema,
            shareCode: z.string().min(4).max(20),
          }),
        )
        .mutation(async ({ input }) => {
          await db.deleteShareCardByCode(input.shareCode, input.deviceId);
          return { ok: true as const };
        }),
    }),
  }),
});

export type AppRouter = typeof appRouter;
