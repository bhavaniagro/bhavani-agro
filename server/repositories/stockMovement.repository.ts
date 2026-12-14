import { db } from "../config/firebase";
import { createShardedRepository, extractYearMonth } from "./shardedStore";

const stockMovDoc = db.collection("erp_production").doc("stock_movements");
const monthsCol = stockMovDoc.collection("months");

const store = createShardedRepository({
    entity: "stockMovements",
    syncModuleKey: "stockMovements",
    parentDocRef: stockMovDoc,
    subCollectionRef: monthsCol,
    getBucketPrefix: (record) => extractYearMonth(record, ["date", "createdAt"]),
});

export async function getAllStockMovements() {
    return store.getAll();
}

export async function createStockMovement(data: Record<string, unknown>) {
    return store.create(data);
}

export async function updateStockMovement(id: string, data: Record<string, unknown>) {
    return store.update(id, data);
}

export async function deleteStockMovement(id: string) {
    return store.remove(id);
}
