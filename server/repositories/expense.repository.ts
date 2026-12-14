import { db } from "../config/firebase";
import { createShardedRepository, extractYearMonth } from "./shardedStore";

const expensesDoc = db.collection("erp_finance_docs").doc("expenses");
const monthsCol = expensesDoc.collection("months");

const store = createShardedRepository({
    entity: "expenses",
    syncModuleKey: "expenses",
    parentDocRef: expensesDoc,
    subCollectionRef: monthsCol,
    getBucketPrefix: (record) => extractYearMonth(record, ["date", "createdAt"]),
});

export async function getAllExpenses() {
    return store.getAll();
}

export async function createExpense(data: Record<string, unknown>) {
    return store.create(data);
}

export async function updateExpense(id: string, data: Record<string, unknown>) {
    return store.update(id, data);
}

export async function deleteExpense(id: string) {
    return store.remove(id);
}
