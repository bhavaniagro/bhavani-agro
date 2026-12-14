import { db } from "../config/firebase";
import { getSyncState, updateCachedSyncStateModule, registerCacheReset } from "./shardedStore";

const companyDocRef = db.collection("erp_core").doc("company");
const syncStateRef = db.collection("erp_core").doc("sync_state");

let cachedProfile: Record<string, unknown> | null = null;
let cachedUpdatedAt = -1;

registerCacheReset(() => {
    cachedProfile = null;
    cachedUpdatedAt = -1;
});

export async function getCompanyProfile() {
    const syncState = await getSyncState();
    const remoteUpdatedAt = syncState.modules.company?.lastUpdatedAt ?? 0;

    if (cachedProfile !== null && cachedUpdatedAt >= remoteUpdatedAt) {
        return cachedProfile;
    }

    const doc = await companyDocRef.get();
    if (!doc.exists) {
        cachedProfile = null;
        cachedUpdatedAt = remoteUpdatedAt;
        return null;
    }

    const raw = doc.data() || {};
    cachedProfile = {
        ...raw,
        id: String(raw.id || doc.id),
    };
    cachedUpdatedAt = remoteUpdatedAt;
    return cachedProfile;
}

export async function updateCompanyProfile(data: Record<string, unknown>) {
    const now = new Date();
    const nowMs = now.getTime();
    const existing = (await getCompanyProfile()) || {};

    const merged: Record<string, unknown> = {
        ...existing,
        ...data,
        id: String(data.id || existing.id || "profile"),
        updatedAt: now,
    };

    const payload = {
        ...merged,
        location: {
            address: merged.address ?? "",
            city: merged.city ?? "",
            state: merged.state ?? "",
            pincode: merged.pincode ?? "",
        },
        bankDetails: {
            bankName: merged.bankName ?? "",
            accountNo: merged.accountNo ?? "",
            ifscCode: merged.ifscCode ?? "",
            branch: merged.branch ?? "",
        },
    };

    const batch = db.batch();
    batch.set(companyDocRef, payload, { merge: true });
    batch.set(
        syncStateRef,
        {
            schemaVersion: 2,
            updatedAt: now.toISOString(),
            modules: {
                company: {
                    lastUpdatedAt: nowMs,
                    docCount: 1,
                },
            },
        },
        { merge: true }
    );
    await batch.commit();

    cachedProfile = payload;
    cachedUpdatedAt = nowMs;
    updateCachedSyncStateModule("company", nowMs, 0);

    return payload;
}
