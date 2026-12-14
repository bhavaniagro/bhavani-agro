import type { Customer } from "../../types/erp";
import {
    getCustomersFromApi,
    createCustomerFromApi,
    updateCustomerFromApi,
    deleteCustomerFromApi,
} from "../api/customerApi.service";

export type CreateCustomerInput = Omit<Customer, "id" | "createdAt">;
export type UpdateCustomerInput = Partial<CreateCustomerInput>;

export async function getCustomers(): Promise<Customer[]> {
    return getCustomersFromApi();
}

export async function createCustomer(customer: CreateCustomerInput): Promise<string> {
    const created = await createCustomerFromApi(customer);
    return created.id;
}

export async function updateCustomer(
    customerId: string,
    customer: UpdateCustomerInput
): Promise<void> {
    await updateCustomerFromApi(customerId, customer);
}

export async function deleteCustomer(customerId: string): Promise<void> {
    await deleteCustomerFromApi(customerId);
}
