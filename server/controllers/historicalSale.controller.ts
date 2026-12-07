import type { Request, Response } from "express";
import { fetchHistoricalSales } from "../services/historicalSale.service";

export async function getHistoricalSales(_req: Request, res: Response): Promise<void> {
    try {
        const sales = await fetchHistoricalSales();
        res.json({
            success: true,
            data: sales,
        });
    } catch (error) {
        console.error("Failed to fetch historical sales:", error);
        res.status(500).json({
            success: false,
            message: "Failed to fetch historical sales",
        });
    }
}
