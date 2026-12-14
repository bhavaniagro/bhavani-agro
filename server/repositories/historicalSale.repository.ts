import { db } from "../config/firebase";

const historicalSalesCollection = db.collection("historicalSales");

export async function getAllHistoricalSales() {
    const snapshot = await historicalSalesCollection.get();
    return snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
    }));
}
