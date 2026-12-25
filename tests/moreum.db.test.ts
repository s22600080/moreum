import { describe, expect, it } from "vitest";

import { appRouter } from "../server/routers";
import type { TrpcContext } from "../server/_core/context";
import {
  deriveVaultToken,
  emptyMoreumData,
  generateVaultKey,
  openVaultData,
  sealVaultData,
  type MoreumData,
} from "../shared/moreum";

function createAnonContext(): TrpcContext {
  return {
    user: null,
    req: {} as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

const hasDatabase = Boolean(process.env.DATABASE_URL);
const isIsolated = process.env.MOREUM_DB_INTEGRATION === "1";

describe.skipIf(!hasDatabase || !isIsolated)(
  "Moreum tRPC + MySQL integration (isolated DB)",
  () => {
    const caller = appRouter.createCaller(createAnonContext());
    const deviceId = `test_device_${Date.now()}`;

    it("syncs, merges, pulls, and wipes device records in MySQL", async () => {
      const firstPayload: MoreumData = {
        ...emptyMoreumData(),
        log: [
          {
            id: "int-log-1",
            at: 1700000001000,
            d: "2026. 12. 20.",
            ans: [{ q: "연락할 때 더 편한 건?", a: "문자" }],
            obs: [],
          },
        ],
      };

      const sync1 = await caller.moreum.device.sync({
        deviceId,
        data: firstPayload,
      });
      expect(sync1.ok).toBe(true);
      expect(sync1.revision).toBe(1);
      expect(sync1.sentenceCount).toBe(1);

      const pulled = await caller.moreum.device.pull({ deviceId });
      expect(pulled.found).toBe(true);
      expect(pulled.data.log[0].id).toBe("int-log-1");

      // Second sync merges with existing server state and increments revision
      const sync2 = await caller.moreum.device.sync({
        deviceId,
        data: {
          ...emptyMoreumData(),
          log: [
            {
              id: "int-log-2",
              at: 1700000002000,
              d: "2026. 12. 21.",
              ans: [{ q: "집중이 잘 되는 곳은?", a: "조용한 곳" }],
              obs: [],
            },
          ],
        },
      });
      expect(sync2.revision).toBe(2);
      expect(sync2.data.log.map((l) => l.id).sort()).toEqual([
        "int-log-1",
        "int-log-2",
      ]);

      const wiped = await caller.moreum.device.wipe({ deviceId });
      expect(wiped.ok).toBe(true);
      const afterWipe = await caller.moreum.device.pull({ deviceId });
      expect(afterWipe.found).toBe(false);
    });

    it("creates, reads, updates (with optimistic concurrency conflict check), and deletes encrypted vaults", async () => {
      const key = generateVaultKey();
      const token = deriveVaultToken(key);
      const blob1 = sealVaultData(key, {
        ...emptyMoreumData(),
        log: [
          {
            id: "v-1",
            at: 1700000001000,
            d: "2026. 12. 22.",
            ans: [{ q: "쉬고 싶을 때 가까운 건?", a: "눕기" }],
            obs: [],
          },
        ],
      });

      const created = await caller.moreum.vault.create({ token, blob: blob1 });
      expect(created.revision).toBe(1);

      const getRes = await caller.moreum.vault.get({ token });
      expect(getRes.found).toBe(true);
      if (getRes.found) {
        const decrypted = openVaultData<MoreumData>(key, getRes.blob);
        expect(decrypted.log[0].ans[0].a).toBe("눕기");
      }

      // Valid update from revision 1 -> 2
      const blob2 = sealVaultData(key, {
        ...emptyMoreumData(),
        log: [
          {
            id: "v-2",
            at: 1700000002000,
            d: "2026. 12. 23.",
            ans: [{ q: "쉬고 싶을 때 가까운 건?", a: "걷기" }],
            obs: [],
          },
        ],
      });
      const updated = await caller.moreum.vault.update({
        token,
        blob: blob2,
        baseRevision: 1,
      });
      expect(updated.status).toBe("ok");
      if (updated.status === "ok") {
        expect(updated.revision).toBe(2);
      }

      // Stale update with baseRevision 1 -> returns conflict with current blob!
      const stale = await caller.moreum.vault.update({
        token,
        blob: blob1,
        baseRevision: 1,
      });
      expect(stale.status).toBe("conflict");

      const delRes = await caller.moreum.vault.delete({ token });
      expect(delRes.ok).toBe(true);
      const missing = await caller.moreum.vault.get({ token });
      expect(missing.found).toBe(false);
    });

    it("creates, looks up by shareCode, lists, and deletes Self-Manual share cards", async () => {
      const created = await caller.moreum.shareCard.create({
        deviceId,
        title: "테스트 나 설명서",
        theme: "plum",
        sections: [
          {
            name: "누군가와 이야기할 때",
            lines: ["연락은 문자가 편해요."],
          },
        ],
      });
      expect(created.shareCode.length).toBeGreaterThanOrEqual(6);

      const fetched = await caller.moreum.shareCard.getByCode({
        shareCode: created.shareCode,
      });
      expect(fetched.found).toBe(true);
      if (fetched.found) {
        expect(fetched.card.title).toBe("테스트 나 설명서");
        expect(fetched.card.theme).toBe("plum");
        expect(fetched.card.sections[0].lines[0]).toContain("문자가 편해요");
      }

      const listed = await caller.moreum.shareCard.list({ deviceId });
      expect(listed.some((c) => c.shareCode === created.shareCode)).toBe(true);

      const removed = await caller.moreum.shareCard.delete({
        deviceId,
        shareCode: created.shareCode,
      });
      expect(removed.ok).toBe(true);
      const afterRemove = await caller.moreum.shareCard.getByCode({
        shareCode: created.shareCode,
      });
      expect(afterRemove.found).toBe(false);
    });
  },
);
