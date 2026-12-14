import { db } from "../config/firebase";
import { createShardedRepository, extractYearMonth } from "./shardedStore";

const batchesDoc = db.collection("erp_production").doc("batches");
const monthsCol = batchesDoc.collection("months");

const store = createShardedRepository({
    entity: "productionBatches",
    syncModuleKey: "productionBatches",
    parentDocRef: batchesDoc,
    subCollectionRef: monthsCol,
    getBucketPrefix: (record) => extractYearMonth(record, ["productionDate", "createdAt"]),
});

export async function getAllProductionBatches() {
    return store.getAll();
}

export async function createProductionBatch(data: Record<string, unknown>) {
    return store.create(data);
}

export async function updateProductionBatch(id: string, data: Record<string, unknown>) {
    return store.update(id, data);
}

export async function deleteProductionBatch(id: string) {
    return store.remove(id);
}
