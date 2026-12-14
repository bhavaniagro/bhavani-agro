import type {
    Customer,
    Lead,
    SalesOrder,
    PurchaseOrder,
    GRN,
    QCInspection,
    ProductionOrder,
    ProductionBatch,
    FinishedProduct,
    RawMaterial,
    DispatchChallan,
    SalesInvoice,
    PaymentTransaction,
    ExpenseRecord,
} from "../../types/erp";
import { API_BASE_URL } from "../../config/apiConfig";

async function upsertViaApi<T extends { id: string }>(
    resourcePath: string,
    item: T
): Promise<void> {
    const res = await fetch(`${API_BASE_URL}/${resourcePath}/${encodeURIComponent(item.id)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(item),
    });
    if (!res.ok) {
        throw new Error(`Failed to persist ${resourcePath}/${item.id}: ${res.status}`);
    }
}

export async function persistCustomer(item: Customer): Promise<void> {
    await upsertViaApi("customers", item);
}

export async function persistLead(item: Lead): Promise<void> {
    await upsertViaApi("leads", item);
}

export async function persistSalesOrder(item: SalesOrder): Promise<void> {
    await upsertViaApi("sales-orders", item);
}

export async function persistPurchaseOrder(item: PurchaseOrder): Promise<void> {
    await upsertViaApi("purchase-orders", item);
}

export async function persistGRN(item: GRN): Promise<void> {
    await upsertViaApi("grns", item);
}

export async function persistQCInspection(item: QCInspection): Promise<void> {
    await upsertViaApi("qc-inspections", item);
}

export async function persistProductionOrder(item: ProductionOrder): Promise<void> {
    await upsertViaApi("production-orders", item);
}

export async function persistProductionBatch(item: ProductionBatch): Promise<void> {
    await upsertViaApi("production-batches", item);
}

export async function persistFinishedProduct(item: FinishedProduct): Promise<void> {
    await upsertViaApi("products", item);
}

export async function persistRawMaterial(item: RawMaterial): Promise<void> {
    await upsertViaApi("raw-materials", item);
}

export async function persistDispatch(item: DispatchChallan): Promise<void> {
    await upsertViaApi("dispatches", item);
}

export async function persistInvoice(item: SalesInvoice): Promise<void> {
    await upsertViaApi("sales-invoices", item);
}

export async function persistPayment(item: PaymentTransaction): Promise<void> {
    await upsertViaApi("payments", item);
}

export async function persistExpense(item: ExpenseRecord): Promise<void> {
    await upsertViaApi("expenses", item);
}
