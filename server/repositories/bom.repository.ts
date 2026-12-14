import { db } from "../config/firebase";
import { createShardedRepository } from "./shardedStore";

const mastersDoc = db.collection("erp_core").doc("masters");
const catalogsCol = mastersDoc.collection("catalogs");

const store = createShardedRepository({
    entity: "boms",
    syncModuleKey: "boms",
    parentDocRef: mastersDoc,
    subCollectionRef: catalogsCol,
    isSharedCatalog: true,
    getBucketPrefix: () => "boms",
});

export async function getAllBOMs() {
    return store.getAll();
}

export async function createBOM(data: Record<string, unknown>) {
    return store.create(data);
}

export async function updateBOM(id: string, data: Record<string, unknown>) {
    return store.update(id, data);
}

export async function deleteBOM(id: string) {
    return store.remove(id);
}
