import { db } from "../config/firebase";
import { createShardedRepository, extractYearMonth } from "./shardedStore";

const documentsDoc = db.collection("erp_finance_docs").doc("documents");
const monthsCol = documentsDoc.collection("months");

const store = createShardedRepository({
    entity: "documents",
    syncModuleKey: "documents",
    parentDocRef: documentsDoc,
    subCollectionRef: monthsCol,
    getBucketPrefix: (record) => extractYearMonth(record, ["uploadDate", "createdAt"]),
});

export async function getAllDocuments() {
    return store.getAll();
}

export async function createDocument(data: Record<string, unknown>) {
    return store.create(data);
}

export async function updateDocument(id: string, data: Record<string, unknown>) {
    return store.update(id, data);
}

export async function deleteDocument(id: string) {
    return store.remove(id);
}
