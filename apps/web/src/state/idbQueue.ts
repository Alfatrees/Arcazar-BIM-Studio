/**
 * The change queue in the browser's own storage, IndexedDB, through idb (B0.5 T11, D-044). The
 * only module that imports idb. One database, `arcazar-state`, with one store of changes, each
 * carrying its account and project and found by them.
 */
import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { ChangeQueue, NewChange, QueuedChange } from "./queue.js";

const NAME = "arcazar-state";

interface Schema extends DBSchema {
  changes: {
    key: number;
    value: QueuedChange;
    indexes: { project: [string, string] };
  };
}

/** Opens the queue; the database is made on first use. */
export async function openIdbQueue(): Promise<ChangeQueue> {
  const db: IDBPDatabase<Schema> = await openDB<Schema>(NAME, 1, {
    upgrade(made) {
      const store = made.createObjectStore("changes", { keyPath: "key", autoIncrement: true });
      store.createIndex("project", ["account", "project"]);
    },
  });
  const keys = (account: string, project: string) =>
    db.getAllKeysFromIndex("changes", "project", [account, project]);
  return {
    async list(account, project) {
      const found = await db.getAllFromIndex("changes", "project", [account, project]);
      return found.sort((a, b) => a.key - b.key);
    },
    async add(change: NewChange) {
      const tx = db.transaction("changes", "readwrite");
      // The key is given by the store; idb's types want a whole record, so it is added after.
      const key = await tx.store.add(change as QueuedChange);
      await tx.done;
      return { ...change, key };
    },
    async remove(key) {
      await db.delete("changes", key);
    },
    async markSent(key, after) {
      const tx = db.transaction("changes", "readwrite");
      const found = await tx.store.get(key);
      if (found !== undefined) await tx.store.put({ ...found, sentAfter: after });
      await tx.done;
    },
    async release(account, project, option) {
      const tx = db.transaction("changes", "readwrite");
      for (const change of await tx.store.index("project").getAll([account, project])) {
        if (change.option !== option) continue;
        delete change.option;
        await tx.store.put(change);
      }
      await tx.done;
    },
    async purge(account, project) {
      const found = await keys(account, project);
      const tx = db.transaction("changes", "readwrite");
      await Promise.all([...found.map((key) => tx.store.delete(key)), tx.done]);
    },
  };
}
