import { db } from "../config/firebase";
import { createShardedRepository } from "./shardedStore";

const mastersDoc = db.collection("erp_core").doc("masters");
const catalogsCol = mastersDoc.collection("catalogs");

const store = createShardedRepository({
    entity: "vehicles",
    syncModuleKey: "vehicles",
    parentDocRef: mastersDoc,
    subCollectionRef: catalogsCol,
    isSharedCatalog: true,
    getBucketPrefix: () => "vehicles",
});

export async function getAllVehicles() {
    return store.getAll();
}

export async function createVehicle(data: Record<string, unknown>) {
    return store.create(data);
}

export async function updateVehicle(id: string, data: Record<string, unknown>) {
    return store.update(id, data);
}

export async function deleteVehicle(id: string) {
    return store.remove(id);
}
