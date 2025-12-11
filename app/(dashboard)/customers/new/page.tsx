"use client";

import { useRouter } from "next/navigation";
import { PageNavbar } from "@/components/layout/page-navbar";
import { useToast } from "@/components/ui/toast";
import { CustomerForm } from "@/components/customers/customer-form";
import { useCreateCustomer } from "@/lib/queries/customers";
import { handleApiError } from "@/lib/utils/error-handler";
import type { CustomerFormData } from "@/lib/types/customer";

export default function NewCustomerPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const createCustomerMutation = useCreateCustomer();

  const handleSubmit = async (data: CustomerFormData) => {
    try {
      await createCustomerMutation.mutateAsync(data);
      showToast("Customer added successfully", "success");
      router.push("/customers");
    } catch (error: unknown) {
      const errorMessage = handleApiError(error, { operation: "createCustomer" });
      showToast(
        errorMessage.includes("unique") || errorMessage.includes("already exists")
          ? "Phone number already exists" 
          : "Failed to create customer",
        "error"
      );
      throw error; // Re-throw for form to handle
    }
  };

  const handleCancel = () => {
    router.back();
  };

  return (
    <div className="min-h-screen bg-zinc-50 pb-32">
      <PageNavbar
        title="New Customer"
        subtitle="Add a new customer to the system"
        backHref="/customers"
      />

      <div className="p-4">
        <CustomerForm
          mode="create"
          onSubmit={handleSubmit}
          onCancel={handleCancel}
          isLoading={createCustomerMutation.isPending}
        />
      </div>
    </div>
  );
}
