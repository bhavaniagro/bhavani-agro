import { db } from "../config/firebase";
import { createShardedRepository, extractYearMonth } from "./shardedStore";

const dispatchesDoc = db.collection("erp_sales").doc("dispatches");
const monthsCol = dispatchesDoc.collection("months");

const store = createShardedRepository({
    entity: "dispatches",
    syncModuleKey: "dispatches",
    parentDocRef: dispatchesDoc,
    subCollectionRef: monthsCol,
    getBucketPrefix: (record) => extractYearMonth(record, ["dispatchDate", "createdAt"]),
});

export async function getAllDispatches() {
    return store.getAll();
}

export async function createDispatch(data: Record<string, unknown>) {
    return store.create(data);
}

export async function updateDispatch(id: string, data: Record<string, unknown>) {
    return store.update(id, data);
}

export async function deleteDispatch(id: string) {
    return store.remove(id);
}
