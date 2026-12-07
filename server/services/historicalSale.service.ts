import { getAllHistoricalSales } from "../repositories/historicalSale.repository";

export async function fetchHistoricalSales() {
    return getAllHistoricalSales();
}
