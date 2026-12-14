import { db } from "../config/firebase";
import { createShardedRepository } from "./shardedStore";

const mastersDoc = db.collection("erp_core").doc("masters");
const catalogsCol = mastersDoc.collection("catalogs");

const store = createShardedRepository({
    entity: "machinery",
    syncModuleKey: "machinery",
    parentDocRef: mastersDoc,
    subCollectionRef: catalogsCol,
    isSharedCatalog: true,
    getBucketPrefix: () => "machinery",
});

export async function getAllMachinery() {
    return store.getAll();
}

export async function createMachinery(data: Record<string, unknown>) {
    return store.create(data);
}

export async function updateMachinery(id: string, data: Record<string, unknown>) {
    return store.update(id, data);
}

export async function deleteMachinery(id: string) {
    return store.remove(id);
}
