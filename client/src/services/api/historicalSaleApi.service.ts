import type { HistoricalSale } from "../../types/erp";
import { API_BASE_URL } from "../../config/apiConfig";

export async function getHistoricalSalesFromApi(since?: string): Promise<HistoricalSale[]> {
    const url = since
        ? `${API_BASE_URL}/historical-sales?since=${encodeURIComponent(since)}`
        : `${API_BASE_URL}/historical-sales`;
    const response = await fetch(url);
    if (!response.ok) throw new Error("Failed to fetch historical sales");
    const result = await response.json();
    return result.data;
}
