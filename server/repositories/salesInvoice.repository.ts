import { db } from "../config/firebase";
import { createShardedRepository, extractYearMonth } from "./shardedStore";

const invoicesDoc = db.collection("erp_finance_docs").doc("sales_invoices");
const monthsCol = invoicesDoc.collection("months");

const store = createShardedRepository({
    entity: "salesInvoices",
    syncModuleKey: "salesInvoices",
    parentDocRef: invoicesDoc,
    subCollectionRef: monthsCol,
    getBucketPrefix: (record) => extractYearMonth(record, ["invoiceDate", "createdAt"]),
});

export async function getAllSalesInvoices() {
    return store.getAll();
}

export async function createSalesInvoice(data: Record<string, unknown>) {
    return store.create(data);
}

export async function updateSalesInvoice(id: string, data: Record<string, unknown>) {
    return store.update(id, data);
}

export async function deleteSalesInvoice(id: string) {
    return store.remove(id);
}
