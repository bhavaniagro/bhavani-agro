import { db } from "../config/firebase";
import { createShardedRepository, extractYearMonth } from "./shardedStore";

const ordersDoc = db.collection("erp_sales").doc("orders");
const monthsCol = ordersDoc.collection("months");

const store = createShardedRepository({
    entity: "salesOrders",
    syncModuleKey: "salesOrders",
    parentDocRef: ordersDoc,
    subCollectionRef: monthsCol,
    getBucketPrefix: (record) => extractYearMonth(record, ["orderDate", "createdAt"]),
});

export async function getAllSalesOrders() {
    return store.getAll();
}

export async function createSalesOrder(data: Record<string, unknown>) {
    return store.create(data);
}

export async function updateSalesOrder(id: string, data: Record<string, unknown>) {
    return store.update(id, data);
}

export async function deleteSalesOrder(id: string): Promise<void> {
    await store.remove(id);
}
