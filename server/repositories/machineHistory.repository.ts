import { db } from "../config/firebase";
import { createShardedRepository, extractYearMonth } from "./shardedStore";

const mastersDoc = db.collection("erp_core").doc("masters");
const historyCol = mastersDoc.collection("machine_history");

const store = createShardedRepository({
    entity: "machineStatusHistory",
    syncModuleKey: "machineHistory",
    parentDocRef: mastersDoc,
    subCollectionRef: historyCol,
    isSharedCatalog: true,
    getBucketPrefix: (record) => extractYearMonth(record, ["changedAt", "createdAt"]),
});

export async function getAllMachineHistory() {
    const docs = (await store.getAll()) as Array<{ id: string; changedAt?: string; [key: string]: unknown }>;
    return docs.sort((a, b) => {
        const ta = a.changedAt ? new Date(a.changedAt).getTime() : 0;
        const tb = b.changedAt ? new Date(b.changedAt).getTime() : 0;
        return tb - ta;
    });
}

export async function createMachineHistory(data: Record<string, unknown>) {
    return store.create(data);
}

export async function deleteMachineHistory(id: string) {
    return store.remove(id);
}
