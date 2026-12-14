import { FieldPath, FieldValue, Timestamp } from "firebase-admin/firestore";
import type { DocumentReference, CollectionReference } from "firebase-admin/firestore";
import { db } from "../config/firebase";

const SOFT_CAP_BYTES = 650_000;
const SYNC_STATE_TTL_MS = 5_000;

export interface SyncModuleState {
    lastUpdatedAt: number;
    recordCount?: number;
    shards?: number;
    docCount?: number;
}

export interface SyncStateDoc {
    schemaVersion: number;
    updatedAt: string;
    modules: Record<string, SyncModuleState>;
}

interface ShardManifestEntry {
    bucket: string;
    shard: number;
    count: number;
    approxBytes: number;
    isFull: boolean;
    updatedAt: number;
}

export interface ShardedEntityConfig {
    entity: string;
    syncModuleKey: string;
    parentDocRef: DocumentReference;
    subCollectionRef: CollectionReference;
    /** True when multiple entity types share one subcollection (e.g. erp_core/masters/catalogs). */
    isSharedCatalog?: boolean;
    /** Computes the bucket prefix for a record (e.g. "2026-12", "active", "bhavnagar_2025-04"). */
    getBucketPrefix: (record: Record<string, unknown>) => string;
}

let cachedSyncState: { data: SyncStateDoc; fetchedAt: number } | null = null;
let inFlightSyncState: Promise<SyncStateDoc> | null = null;

const syncStateRef = db.collection("erp_core").doc("sync_state");

function normalizeForSize(value: unknown): unknown {
    if (value instanceof Timestamp) {
        return { __ts: true, seconds: value.seconds, nanoseconds: value.nanoseconds };
    }
    if (value instanceof Date) {
        return value.toISOString();
    }
    if (Array.isArray(value)) {
        return value.map(normalizeForSize);
    }
    if (value && typeof value === "object") {
        const out: Record<string, unknown> = {};
        for (const key of Object.keys(value as Record<string, unknown>)) {
            out[key] = normalizeForSize((value as Record<string, unknown>)[key]);
        }
        return out;
    }
    return value;
}

function estimateBytes(obj: unknown): number {
    return Buffer.byteLength(JSON.stringify(normalizeForSize(obj)), "utf8");
}

export function extractYearMonth(
    record: Record<string, unknown>,
    dateFields: string[]
): string {
    for (const field of dateFields) {
        const raw = record[field];
        if (!raw) continue;
        if (raw instanceof Timestamp) {
            return raw.toDate().toISOString().slice(0, 7);
        }
        if (raw instanceof Date && !isNaN(raw.getTime())) {
            return raw.toISOString().slice(0, 7);
        }
        if (typeof raw === "string") {
            const isoMatch = raw.match(/^(\d{4})-(\d{2})/);
            if (isoMatch) return `${isoMatch[1]}-${isoMatch[2]}`;
            const dmyMatch = raw.match(/^(\d{2})[/-](\d{2})[/-](\d{4})/);
            if (dmyMatch) return `${dmyMatch[3]}-${dmyMatch[2]}`;
            const parsed = new Date(raw);
            if (!isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 7);
        }
    }
    return "undated";
}

/**
 * Fetches erp_core/sync_state using a short TTL and single-flight coalescing so
 * parallel dashboard polls share 1 Firestore read instead of 24.
 */
export async function getSyncState(force = false): Promise<SyncStateDoc> {
    const now = Date.now();
    if (!force && cachedSyncState && now - cachedSyncState.fetchedAt < SYNC_STATE_TTL_MS) {
        return cachedSyncState.data;
    }
    if (inFlightSyncState) {
        return inFlightSyncState;
    }

    inFlightSyncState = (async () => {
        try {
            const snap = await syncStateRef.get();
            const raw = snap.exists ? (snap.data() as Partial<SyncStateDoc>) : {};
            const data: SyncStateDoc = {
                schemaVersion: raw.schemaVersion ?? 2,
                updatedAt: raw.updatedAt ?? new Date(0).toISOString(),
                modules: raw.modules ?? {},
            };
            cachedSyncState = { data, fetchedAt: Date.now() };
            return data;
        } finally {
            inFlightSyncState = null;
        }
    })();

    return inFlightSyncState;
}

export function updateCachedSyncStateModule(
    moduleKey: string,
    lastUpdatedAt: number,
    countDelta: number
): void {
    if (!cachedSyncState) return;
    const prev = cachedSyncState.data.modules[moduleKey] || { lastUpdatedAt: 0, recordCount: 0 };
    cachedSyncState.data.modules[moduleKey] = {
        ...prev,
        lastUpdatedAt,
        recordCount: Math.max(0, (prev.recordCount ?? 0) + countDelta),
    };
    cachedSyncState.data.updatedAt = new Date(lastUpdatedAt).toISOString();
    cachedSyncState.fetchedAt = Date.now();
}

const repoClearCallbacks: Array<() => void> = [];

export function registerCacheReset(cb: () => void): void {
    repoClearCallbacks.push(cb);
}

export function clearRepositoryCaches(): void {
    cachedSyncState = null;
    for (const cb of repoClearCallbacks) {
        cb();
    }
}

export interface ShardedRepository {
    getAll: () => Promise<Array<Record<string, unknown>>>;
    create: (data: Record<string, unknown>) => Promise<Record<string, unknown>>;
    update: (id: string, data: Record<string, unknown>) => Promise<Record<string, unknown>>;
    remove: (id: string) => Promise<{ success: boolean; id: string }>;
}

/**
 * Creates a sharded, byte-capped repository backed by a domain parent doc + subcollection.
 */
export function createShardedRepository(config: ShardedEntityConfig): ShardedRepository {
    let itemsCache: Map<string, Record<string, unknown>> | null = null;
    let itemsCacheUpdatedAt = -1;
    let idToShardCache: Record<string, string> | null = null;
    let manifestCache: Record<string, ShardManifestEntry> | null = null;

    repoClearCallbacks.push(() => {
        itemsCache = null;
        itemsCacheUpdatedAt = -1;
        idToShardCache = null;
        manifestCache = null;
    });

    const loadParentMetadata = async (): Promise<{
        idToShard: Record<string, string>;
        shardManifest: Record<string, ShardManifestEntry>;
    }> => {
        if (idToShardCache && manifestCache) {
            return { idToShard: idToShardCache, shardManifest: manifestCache };
        }
        const parentSnap = await config.parentDocRef.get();
        const data = parentSnap.exists ? parentSnap.data() || {} : {};
        if (config.isSharedCatalog) {
            idToShardCache = { ...((data.idToShard?.[config.entity] as Record<string, string>) || {}) };
            manifestCache = { ...((data.shardManifest?.[config.entity] as Record<string, ShardManifestEntry>) || {}) };
        } else {
            idToShardCache = { ...((data.idToShard as Record<string, string>) || {}) };
            manifestCache = { ...((data.shardManifest as Record<string, ShardManifestEntry>) || {}) };
        }
        return { idToShard: idToShardCache, shardManifest: manifestCache };
    };

    const getAll = async (): Promise<Array<Record<string, unknown>>> => {
        const syncState = await getSyncState();
        const mod = syncState.modules[config.syncModuleKey];
        const remoteUpdatedAt = mod?.lastUpdatedAt ?? 0;

        if (itemsCache !== null && itemsCacheUpdatedAt >= remoteUpdatedAt) {
            return Array.from(itemsCache.values());
        }

        if (mod && mod.recordCount === 0) {
            itemsCache = new Map();
            itemsCacheUpdatedAt = remoteUpdatedAt;
            idToShardCache = {};
            manifestCache = {};
            return [];
        }

        const nextItems = new Map<string, Record<string, unknown>>();
        const nextIdToShard: Record<string, string> = {};
        const nextManifest: Record<string, ShardManifestEntry> = {};

        let docsToRead: FirebaseFirestore.DocumentSnapshot[] = [];
        if (config.isSharedCatalog) {
            const { shardManifest } = await loadParentMetadata();
            const shardIds = Object.keys(shardManifest);
            if (shardIds.length === 0) {
                itemsCache = nextItems;
                itemsCacheUpdatedAt = remoteUpdatedAt;
                return [];
            }
            const refs = shardIds.map((sid) => config.subCollectionRef.doc(sid));
            docsToRead = await db.getAll(...refs);
        } else {
            const snap = await config.subCollectionRef.get();
            docsToRead = snap.docs;
        }

        for (const docSnap of docsToRead) {
            if (!docSnap.exists) continue;
            const data = docSnap.data() || {};
            if (config.isSharedCatalog && data.entity !== config.entity) continue;

            const shardItems = (data.items as Record<string, Record<string, unknown>>) || {};
            for (const [id, rec] of Object.entries(shardItems)) {
                nextItems.set(id, { ...rec, id: String(rec.id || id) });
                nextIdToShard[id] = docSnap.id;
            }
            nextManifest[docSnap.id] = {
                bucket: String(data.bucket || config.entity),
                shard: Number(data.shard || 0),
                count: Object.keys(shardItems).length,
                approxBytes: Number(data.approxBytes || 0),
                isFull: Boolean(data.isFull),
                updatedAt: Number(data.updatedAt || 0),
            };
        }

        itemsCache = nextItems;
        itemsCacheUpdatedAt = remoteUpdatedAt;
        idToShardCache = nextIdToShard;
        manifestCache = nextManifest;
        return Array.from(nextItems.values());
    };

    const create = async (data: Record<string, unknown>): Promise<Record<string, unknown>> => {
        const id = data.id ? String(data.id) : config.subCollectionRef.doc().id;
        const now = new Date();
        const nowMs = now.getTime();
        const payload: Record<string, unknown> = {
            ...data,
            id,
            createdAt: data.createdAt ?? now,
            updatedAt: now,
        };

        const { idToShard, shardManifest } = await loadParentMetadata();

        // If ID already exists, delegate to update to avoid duplicate entries across shards
        if (idToShard[id]) {
            return update(id, payload);
        }

        const bucketPrefix = config.getBucketPrefix(payload);
        const recBytes = estimateBytes({ [id]: payload });

        // Find latest non-full shard in this bucket that stays within SOFT_CAP_BYTES
        let targetShardId: string | null = null;
        let targetShardIdx = 0;
        let isNewShard = true;

        const matchingShards = Object.entries(shardManifest)
            .filter(([, meta]) => meta.bucket === bucketPrefix)
            .sort((a, b) => a[1].shard - b[1].shard);

        if (matchingShards.length > 0) {
            const [lastId, lastMeta] = matchingShards[matchingShards.length - 1];
            if (!lastMeta.isFull && lastMeta.approxBytes + recBytes <= SOFT_CAP_BYTES) {
                targetShardId = lastId;
                targetShardIdx = lastMeta.shard;
                isNewShard = false;
            } else {
                targetShardIdx = lastMeta.shard + 1;
            }
        }

        if (!targetShardId) {
            targetShardId = `${bucketPrefix}_${String(targetShardIdx).padStart(2, "0")}`;
        }

        const shardRef = config.subCollectionRef.doc(targetShardId);
        const prevMeta = shardManifest[targetShardId];
        const newApproxBytes = (prevMeta?.approxBytes ?? 256) + recBytes;
        const newCount = (prevMeta?.count ?? 0) + 1;
        const willBeFull = newApproxBytes >= SOFT_CAP_BYTES;

        const batch = db.batch();
        if (isNewShard) {
            batch.set(shardRef, {
                entity: config.entity,
                bucket: bucketPrefix,
                shard: targetShardIdx,
                count: 1,
                approxBytes: newApproxBytes,
                isFull: willBeFull,
                updatedAt: nowMs,
                items: { [id]: payload },
            });
        } else {
            batch.set(
                shardRef,
                {
                    entity: config.entity,
                    bucket: bucketPrefix,
                    shard: targetShardIdx,
                    count: newCount,
                    approxBytes: newApproxBytes,
                    isFull: willBeFull,
                    updatedAt: nowMs,
                    items: { [id]: payload },
                },
                { merge: true }
            );
        }

        const newManifestEntry: ShardManifestEntry = {
            bucket: bucketPrefix,
            shard: targetShardIdx,
            count: newCount,
            approxBytes: newApproxBytes,
            isFull: willBeFull,
            updatedAt: nowMs,
        };

        if (config.isSharedCatalog) {
            batch.set(
                config.parentDocRef,
                {
                    updatedAt: nowMs,
                    counts: { [config.entity]: FieldValue.increment(1) },
                    idToShard: { [config.entity]: { [id]: targetShardId } },
                    shardManifest: { [config.entity]: { [targetShardId]: newManifestEntry } },
                },
                { merge: true }
            );
        } else {
            batch.set(
                config.parentDocRef,
                {
                    entity: config.entity,
                    updatedAt: nowMs,
                    totalCount: FieldValue.increment(1),
                    idToShard: { [id]: targetShardId },
                    shardManifest: { [targetShardId]: newManifestEntry },
                },
                { merge: true }
            );
        }

        batch.set(
            syncStateRef,
            {
                schemaVersion: 2,
                updatedAt: now.toISOString(),
                modules: {
                    [config.syncModuleKey]: {
                        lastUpdatedAt: nowMs,
                        recordCount: FieldValue.increment(1),
                    },
                },
            },
            { merge: true }
        );

        await batch.commit();

        idToShard[id] = targetShardId;
        shardManifest[targetShardId] = newManifestEntry;
        if (itemsCache) {
            itemsCache.set(id, payload);
            itemsCacheUpdatedAt = nowMs;
        }
        updateCachedSyncStateModule(config.syncModuleKey, nowMs, 1);

        return payload;
    };

    const update = async (
        id: string,
        data: Record<string, unknown>
    ): Promise<Record<string, unknown>> => {
        const { idToShard } = await loadParentMetadata();
        const shardId = idToShard[id];
        if (!shardId) {
            return create({ ...data, id });
        }

        const shardRef = config.subCollectionRef.doc(shardId);
        let existing = itemsCache?.get(id);
        if (!existing) {
            const snap = await shardRef.get();
            const shardItems = (snap.data()?.items as Record<string, Record<string, unknown>>) || {};
            existing = shardItems[id];
        }

        if (!existing) {
            return create({ ...data, id });
        }

        const now = new Date();
        const nowMs = now.getTime();
        const merged: Record<string, unknown> = {
            ...existing,
            ...data,
            id,
            updatedAt: now,
        };

        const batch = db.batch();
        batch.update(
            shardRef,
            new FieldPath("items", id),
            merged,
            "updatedAt",
            nowMs
        );
        batch.set(
            syncStateRef,
            {
                updatedAt: now.toISOString(),
                modules: {
                    [config.syncModuleKey]: {
                        lastUpdatedAt: nowMs,
                    },
                },
            },
            { merge: true }
        );
        await batch.commit();

        if (itemsCache) {
            itemsCache.set(id, merged);
            itemsCacheUpdatedAt = nowMs;
        }
        updateCachedSyncStateModule(config.syncModuleKey, nowMs, 0);

        return merged;
    };

    const remove = async (id: string): Promise<{ success: boolean; id: string }> => {
        const { idToShard, shardManifest } = await loadParentMetadata();
        const shardId = idToShard[id];
        if (!shardId) {
            return { success: true, id };
        }

        const now = new Date();
        const nowMs = now.getTime();
        const shardRef = config.subCollectionRef.doc(shardId);

        const batch = db.batch();
        batch.update(
            shardRef,
            new FieldPath("items", id),
            FieldValue.delete(),
            "count",
            FieldValue.increment(-1),
            "updatedAt",
            nowMs
        );

        if (config.isSharedCatalog) {
            batch.update(
                config.parentDocRef,
                new FieldPath("idToShard", config.entity, id),
                FieldValue.delete(),
                new FieldPath("counts", config.entity),
                FieldValue.increment(-1),
                new FieldPath("shardManifest", config.entity, shardId, "count"),
                FieldValue.increment(-1),
                "updatedAt",
                nowMs
            );
        } else {
            batch.update(
                config.parentDocRef,
                new FieldPath("idToShard", id),
                FieldValue.delete(),
                "totalCount",
                FieldValue.increment(-1),
                new FieldPath("shardManifest", shardId, "count"),
                FieldValue.increment(-1),
                "updatedAt",
                nowMs
            );
        }

        batch.set(
            syncStateRef,
            {
                updatedAt: now.toISOString(),
                modules: {
                    [config.syncModuleKey]: {
                        lastUpdatedAt: nowMs,
                        recordCount: FieldValue.increment(-1),
                    },
                },
            },
            { merge: true }
        );

        await batch.commit();

        delete idToShard[id];
        if (shardManifest[shardId]) {
            shardManifest[shardId].count = Math.max(0, shardManifest[shardId].count - 1);
        }
        if (itemsCache) {
            itemsCache.delete(id);
            itemsCacheUpdatedAt = nowMs;
        }
        updateCachedSyncStateModule(config.syncModuleKey, nowMs, -1);

        return { success: true, id };
    };

    return { getAll, create, update, remove };
}
