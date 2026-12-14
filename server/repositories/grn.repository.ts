import { db } from "../config/firebase";
import { createShardedRepository, extractYearMonth } from "./shardedStore";

const grnsDoc = db.collection("erp_procurement").doc("grns");
const monthsCol = grnsDoc.collection("months");

const store = createShardedRepository({
    entity: "grns",
    syncModuleKey: "grns",
    parentDocRef: grnsDoc,
    subCollectionRef: monthsCol,
    getBucketPrefix: (record) => extractYearMonth(record, ["date", "createdAt"]),
});

export async function getAllGRNs() {
    return store.getAll();
}

export async function createGRN(data: Record<string, unknown>) {
    return store.create(data);
}

export async function updateGRN(id: string, data: Record<string, unknown>) {
    return store.update(id, data);
}

export async function deleteGRN(id: string): Promise<void> {
    await store.remove(id);
}
