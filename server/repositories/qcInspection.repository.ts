import { db } from "../config/firebase";
import { createShardedRepository, extractYearMonth } from "./shardedStore";

const qcDoc = db.collection("erp_procurement").doc("qc_inspections");
const monthsCol = qcDoc.collection("months");

const store = createShardedRepository({
    entity: "qcInspections",
    syncModuleKey: "qcInspections",
    parentDocRef: qcDoc,
    subCollectionRef: monthsCol,
    getBucketPrefix: (record) => extractYearMonth(record, ["inspectionDate", "createdAt"]),
});

export async function getAllQCInspections() {
    return store.getAll();
}

export async function createQCInspection(data: Record<string, unknown>) {
    return store.create(data);
}

export async function updateQCInspection(id: string, data: Record<string, unknown>) {
    return store.update(id, data);
}

export async function deleteQCInspection(id: string) {
    return store.remove(id);
}
