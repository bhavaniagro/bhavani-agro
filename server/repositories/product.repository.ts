import { db } from "../config/firebase";
import { createShardedRepository } from "./shardedStore";

const mastersDoc = db.collection("erp_core").doc("masters");
const catalogsCol = mastersDoc.collection("catalogs");

const store = createShardedRepository({
    entity: "products",
    syncModuleKey: "products",
    parentDocRef: mastersDoc,
    subCollectionRef: catalogsCol,
    isSharedCatalog: true,
    getBucketPrefix: () => "products",
});

export async function getAllProducts() {
    return store.getAll();
}

export async function createProduct(data: Record<string, unknown>) {
    return store.create(data);
}

export async function updateProduct(id: string, data: Record<string, unknown>) {
    return store.update(id, data);
}

export async function deleteProduct(id: string): Promise<void> {
    await store.remove(id);
}
