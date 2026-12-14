import { Router } from "express";
import { getHistoricalSales } from "../controllers/historicalSale.controller";

const router = Router();

router.get("/", getHistoricalSales);

export default router;
