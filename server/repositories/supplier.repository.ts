import { db } from "../config/firebase";
import { createShardedRepository } from "./shardedStore";

const mastersDoc = db.collection("erp_core").doc("masters");
const catalogsCol = mastersDoc.collection("catalogs");

const store = createShardedRepository({
    entity: "suppliers",
    syncModuleKey: "suppliers",
    parentDocRef: mastersDoc,
    subCollectionRef: catalogsCol,
    isSharedCatalog: true,
    getBucketPrefix: () => "suppliers",
});

export async function getAllSuppliers() {
    return store.getAll();
}

export async function createSupplier(data: Record<string, unknown>) {
    return store.create(data);
}

export async function updateSupplier(id: string, data: Record<string, unknown>) {
    return store.update(id, data);
}

export async function deleteSupplier(id: string): Promise<void> {
    await store.remove(id);
}
