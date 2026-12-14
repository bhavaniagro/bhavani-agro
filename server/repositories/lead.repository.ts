import { db } from "../config/firebase";
import { createShardedRepository, extractYearMonth } from "./shardedStore";

const leadsDoc = db.collection("erp_sales").doc("leads");
const bucketsCol = leadsDoc.collection("buckets");

const store = createShardedRepository({
    entity: "leads",
    syncModuleKey: "leads",
    parentDocRef: leadsDoc,
    subCollectionRef: bucketsCol,
    getBucketPrefix: (record) => {
        const status = String(record.status || "");
        if (status === "Won" || status === "Lost") {
            return `closed_${extractYearMonth(record, ["updatedAt", "createdAt"])}`;
        }
        return "active";
    },
});

export async function getAllLeads() {
    return store.getAll();
}

export async function createLead(data: Record<string, unknown>) {
    return store.create(data);
}

export async function updateLead(id: string, data: Record<string, unknown>) {
    return store.update(id, data);
}

export async function deleteLead(id: string): Promise<void> {
    await store.remove(id);
}
