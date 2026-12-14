import { db } from "../config/firebase";
import { createShardedRepository } from "./shardedStore";

const mastersDoc = db.collection("erp_core").doc("masters");
const catalogsCol = mastersDoc.collection("catalogs");

const store = createShardedRepository({
    entity: "customers",
    syncModuleKey: "customers",
    parentDocRef: mastersDoc,
    subCollectionRef: catalogsCol,
    isSharedCatalog: true,
    getBucketPrefix: () => "customers",
});

export async function getAllCustomers() {
    return store.getAll();
}

export async function createCustomer(data: Record<string, unknown>) {
    return store.create(data);
}

export async function updateCustomer(id: string, data: Record<string, unknown>) {
    return store.update(id, data);
}

export async function deleteCustomer(id: string): Promise<void> {
    await store.remove(id);
}
