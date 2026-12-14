import type { Request, Response, NextFunction } from "express";
import { clearRepositoryCaches, getSyncState } from "../repositories/shardedStore";

interface CacheEntry {
    data: any;
    timestamp: number;
    syncUpdatedAt?: number;
}

// Memory cache with 30-second TTL + sync_state validation to protect Firebase reads
const memoryCache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 30 * 1000;

const RESOURCE_TO_SYNC_KEY: Record<string, string> = {
    "/api/leads": "leads",
    "/api/customers": "customers",
    "/api/suppliers": "suppliers",
    "/api/raw-materials": "rawMaterials",
    "/api/products": "products",
    "/api/sales-orders": "salesOrders",
    "/api/historical-sales": "historicalSales",
    "/api/purchase-orders": "purchaseOrders",
    "/api/grns": "grns",
    "/api/production-orders": "productionOrders",
    "/api/production-batches": "productionBatches",
    "/api/qc-inspections": "qcInspections",
    "/api/boms": "boms",
    "/api/stock-movements": "stockMovements",
    "/api/dispatches": "dispatches",
    "/api/vehicles": "vehicles",
    "/api/sales-invoices": "salesInvoices",
    "/api/payments": "payments",
    "/api/expenses": "expenses",
    "/api/employees": "employees",
    "/api/machinery": "machinery",
    "/api/machine-history": "machineHistory",
    "/api/documents": "documents",
    "/api/company": "company",
};

const WRAPPED_LIST_RESOURCES = new Set<string>([
    "/api/leads",
    "/api/customers",
    "/api/suppliers",
    "/api/raw-materials",
    "/api/products",
    "/api/sales-orders",
    "/api/historical-sales",
    "/api/purchase-orders",
    "/api/grns",
    "/api/expenses",
    "/api/employees",
    "/api/machinery",
    "/api/machine-history",
    "/api/documents",
]);

export function getItemTimestamp(item: any): number {
    if (!item || typeof item !== "object") return 0;
    const ts = item.updatedAt || item.createdAt;
    if (!ts) return 0;
    if (typeof ts === "number") return ts;
    if (typeof ts === "string") {
        const parsed = new Date(ts).getTime();
        return isNaN(parsed) ? 0 : parsed;
    }
    if (ts instanceof Date) return ts.getTime();
    if (typeof ts.toDate === "function") return ts.toDate().getTime();
    if (typeof ts._seconds === "number") return ts._seconds * 1000;
    if (typeof ts.seconds === "number") return ts.seconds * 1000;
    return 0;
}

function getResourceBase(url: string): string {
    const cleanUrl = url.split("?")[0];
    const parts = cleanUrl.split("/").filter(Boolean);
    if (parts.length >= 2) {
        return `/${parts[0]}/${parts[1]}`;
    }
    return cleanUrl;
}

function sendFilteredResponse(
    res: Response,
    data: any,
    sinceTime: number | null,
    responder: (body: any) => any = (b) => res.json(b)
): any {
    if (sinceTime !== null) {
        if (Array.isArray(data)) {
            return responder(data.filter((item) => getItemTimestamp(item) > sinceTime));
        }
        if (data && typeof data === "object" && Array.isArray(data.data)) {
            return responder({
                ...data,
                data: data.data.filter((item: any) => getItemTimestamp(item) > sinceTime),
            });
        }
    }
    return responder(data);
}

export function apiCacheMiddleware(req: Request, res: Response, next: NextFunction): void {
    const originalUrl = req.originalUrl || req.url;
    const resourceBase = getResourceBase(originalUrl);
    const method = req.method.toUpperCase();

    if (resourceBase === "/api/health" || resourceBase === "/api/cache" || resourceBase.startsWith("/uploads")) {
        next();
        return;
    }

    const cleanPath = originalUrl.split("?")[0].replace(/\/+$/, "");
    const isListGet = method === "GET" && cleanPath === resourceBase;

    if (isListGet) {
        const cached = memoryCache.get(resourceBase);
        const since = req.query.since as string | undefined;
        const parsedSince = since ? new Date(since).getTime() : NaN;
        const sinceTime = since && !isNaN(parsedSince) ? parsedSince : null;
        const forceRefresh = req.query.refresh === "true" || req.headers["cache-control"] === "no-cache";
        const isExpired = cached ? Date.now() - cached.timestamp > CACHE_TTL_MS : true;

        if (cached && !isExpired && !forceRefresh) {
            sendFilteredResponse(res, cached.data, sinceTime);
            return;
        }

        const syncKey = RESOURCE_TO_SYNC_KEY[resourceBase];
        const handleWithSyncState = async () => {
            let remoteUpdatedAt: number | undefined;
            if (!forceRefresh && syncKey) {
                const syncState = await getSyncState();
                remoteUpdatedAt = syncState.modules[syncKey]?.lastUpdatedAt ?? 0;

                // If cached entry matches sync_state, reuse RAM without reading any shard docs
                if (cached && cached.syncUpdatedAt !== undefined && cached.syncUpdatedAt >= remoteUpdatedAt) {
                    cached.timestamp = Date.now();
                    sendFilteredResponse(res, cached.data, sinceTime);
                    return;
                }

                // Cold cache delta poll: if module wasn't updated after `since`, return empty delta (0 shard reads)
                if (
                    sinceTime !== null &&
                    resourceBase !== "/api/company" &&
                    remoteUpdatedAt <= sinceTime
                ) {
                    if (WRAPPED_LIST_RESOURCES.has(resourceBase)) {
                        res.json({ success: true, data: [] });
                    } else {
                        res.json([]);
                    }
                    return;
                }
            }

            const originalJson = res.json.bind(res);
            res.json = (body: any) => {
                if (res.statusCode >= 200 && res.statusCode < 300 && body !== undefined) {
                    memoryCache.set(resourceBase, {
                        data: body,
                        timestamp: Date.now(),
                        syncUpdatedAt: remoteUpdatedAt,
                    });
                    return sendFilteredResponse(res, body, sinceTime, originalJson);
                }
                return originalJson(body);
            };

            next();
        };

        handleWithSyncState().catch((err) => {
            console.error("Cache sync_state check failed, falling back to direct fetch:", err);
            next();
        });
        return;
    }

    if (["POST", "PUT", "DELETE"].includes(method)) {
        const originalJson = res.json.bind(res);
        res.json = (body: any) => {
            if (res.statusCode >= 200 && res.statusCode < 300) {
                handleMutationCacheUpdate(resourceBase, method, body);
            }
            return originalJson(body);
        };

        next();
        return;
    }

    next();
}

function handleMutationCacheUpdate(
    resourceBase: string,
    method: string,
    body: any
): void {
    const cached = memoryCache.get(resourceBase);
    if (!cached) return;

    let item = body;
    if (body && typeof body === "object" && "data" in body) {
        item = body.data;
    }

    const now = Date.now();
    if (method === "POST" && item && item.id) {
        if (Array.isArray(cached.data)) {
            cached.data = [item, ...cached.data.filter((i: any) => i.id !== item.id)];
        } else if (cached.data && Array.isArray(cached.data.data)) {
            cached.data.data = [item, ...cached.data.data.filter((i: any) => i.id !== item.id)];
        }
        cached.timestamp = now;
        cached.syncUpdatedAt = now;
    } else if (method === "PUT" && item && item.id) {
        if (Array.isArray(cached.data)) {
            cached.data = cached.data.map((i: any) => (i.id === item.id ? { ...i, ...item } : i));
        } else if (cached.data && Array.isArray(cached.data.data)) {
            cached.data.data = cached.data.data.map((i: any) => (i.id === item.id ? { ...i, ...item } : i));
        }
        cached.timestamp = now;
        cached.syncUpdatedAt = now;
    } else {
        memoryCache.delete(resourceBase);
    }
}

export function clearMemoryCache(): void {
    memoryCache.clear();
    clearRepositoryCaches();
}
