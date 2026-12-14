import { db } from "../config/firebase";
import { createShardedRepository, extractYearMonth } from "./shardedStore";

const histDoc = db.collection("erp_sales").doc("historical_sales");
const bucketsCol = histDoc.collection("buckets");

function normalizeBranchSlug(branch: unknown): string {
    const b = String(branch || "").toLowerCase();
    if (b.includes("bhavnagar")) return "bhavnagar";
    if (b.includes("palej")) return "palej";
    return "other";
}

const store = createShardedRepository({
    entity: "historicalSales",
    syncModuleKey: "historicalSales",
    parentDocRef: histDoc,
    subCollectionRef: bucketsCol,
    getBucketPrefix: (record) =>
        `${normalizeBranchSlug(record.branch)}_${extractYearMonth(record, ["orderDate", "createdAt"])}`,
});

export async function getAllHistoricalSales() {
    return store.getAll();
}
