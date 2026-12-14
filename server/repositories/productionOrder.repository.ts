import { db } from "../config/firebase";
import { createShardedRepository, extractYearMonth } from "./shardedStore";

const prodOrdersDoc = db.collection("erp_production").doc("orders");
const monthsCol = prodOrdersDoc.collection("months");

const store = createShardedRepository({
    entity: "productionOrders",
    syncModuleKey: "productionOrders",
    parentDocRef: prodOrdersDoc,
    subCollectionRef: monthsCol,
    getBucketPrefix: (record) => extractYearMonth(record, ["plannedStartDate", "createdAt"]),
});

export async function getAllProductionOrders() {
    return store.getAll();
}

export async function createProductionOrder(data: Record<string, unknown>) {
    return store.create(data);
}

export async function updateProductionOrder(id: string, data: Record<string, unknown>) {
    return store.update(id, data);
}

export async function deleteProductionOrder(id: string) {
    return store.remove(id);
}
