import { db } from "../config/firebase";
import { createShardedRepository, extractYearMonth } from "./shardedStore";

const poDoc = db.collection("erp_procurement").doc("purchase_orders");
const monthsCol = poDoc.collection("months");

const store = createShardedRepository({
    entity: "purchaseOrders",
    syncModuleKey: "purchaseOrders",
    parentDocRef: poDoc,
    subCollectionRef: monthsCol,
    getBucketPrefix: (record) => extractYearMonth(record, ["orderDate", "createdAt"]),
});

export async function getAllPurchaseOrders() {
    return store.getAll();
}

export async function createPurchaseOrder(data: Record<string, unknown>) {
    return store.create(data);
}

export async function updatePurchaseOrder(id: string, data: Record<string, unknown>) {
    return store.update(id, data);
}

export async function deletePurchaseOrder(id: string): Promise<void> {
    await store.remove(id);
}
