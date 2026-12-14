import { db } from "../config/firebase";
import { createShardedRepository } from "./shardedStore";

const mastersDoc = db.collection("erp_core").doc("masters");
const catalogsCol = mastersDoc.collection("catalogs");

const store = createShardedRepository({
    entity: "rawMaterials",
    syncModuleKey: "rawMaterials",
    parentDocRef: mastersDoc,
    subCollectionRef: catalogsCol,
    isSharedCatalog: true,
    getBucketPrefix: () => "rawMaterials",
});

export async function getAllRawMaterials() {
    return store.getAll();
}

export async function createRawMaterial(data: Record<string, unknown>) {
    return store.create(data);
}

export async function updateRawMaterial(id: string, data: Record<string, unknown>) {
    return store.update(id, data);
}

export async function deleteRawMaterial(id: string): Promise<void> {
    await store.remove(id);
}
