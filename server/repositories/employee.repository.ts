import { db } from "../config/firebase";
import { createShardedRepository } from "./shardedStore";

const mastersDoc = db.collection("erp_core").doc("masters");
const catalogsCol = mastersDoc.collection("catalogs");

const store = createShardedRepository({
    entity: "employees",
    syncModuleKey: "employees",
    parentDocRef: mastersDoc,
    subCollectionRef: catalogsCol,
    isSharedCatalog: true,
    getBucketPrefix: () => "employees",
});

export async function getAllEmployees() {
    return store.getAll();
}

export async function createEmployee(data: Record<string, unknown>) {
    return store.create(data);
}

export async function updateEmployee(id: string, data: Record<string, unknown>) {
    return store.update(id, data);
}

export async function deleteEmployee(id: string) {
    return store.remove(id);
}
