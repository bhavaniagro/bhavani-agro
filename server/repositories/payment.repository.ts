import { db } from "../config/firebase";
import { createShardedRepository, extractYearMonth } from "./shardedStore";

const paymentsDoc = db.collection("erp_finance_docs").doc("payments");
const monthsCol = paymentsDoc.collection("months");

const store = createShardedRepository({
    entity: "payments",
    syncModuleKey: "payments",
    parentDocRef: paymentsDoc,
    subCollectionRef: monthsCol,
    getBucketPrefix: (record) => extractYearMonth(record, ["paymentDate", "createdAt"]),
});

export async function getAllPayments() {
    return store.getAll();
}

export async function createPayment(data: Record<string, unknown>) {
    return store.create(data);
}

export async function updatePayment(id: string, data: Record<string, unknown>) {
    return store.update(id, data);
}

export async function deletePayment(id: string) {
    return store.remove(id);
}
