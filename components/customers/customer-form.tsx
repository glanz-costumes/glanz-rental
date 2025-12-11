/**
 * Reusable Customer Form Component
 * 
 * A comprehensive, accessible form component for creating and editing customers.
 * Features:
 * - Form validation using react-hook-form + zod
 * - Input sanitization
 * - Accessibility (ARIA labels, roles)
 * - Error handling
 * - Loading states
 * 
 * @module components/customers/customer-form
 */

import { memo } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Select, SelectItem } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { useCustomerForm } from "@/lib/hooks/use-customer-form";
import { IdProofUpload } from "@/components/customers/id-proof-upload";
import { logger } from "@/lib/utils/logger";
import type { Customer } from "@/lib/types";
import type { CustomerFormData } from "@/lib/types/customer";

export interface CustomerFormProps {
  /** Initial data for edit mode */
  initialData?: Customer | null;
  /** Form submission handler */
  onSubmit: (data: CustomerFormData) => Promise<void>;
  /** Cancel handler */
  onCancel: () => void;
  /** Form mode: create or edit */
  mode: "create" | "edit";
  /** Loading state */
  isLoading?: boolean;
}

/**
 * Customer Form Component
 * 
 * @param props - CustomerFormProps
 * @returns JSX.Element
 * 
 * @example
 * ```tsx
 * <CustomerForm
 *   mode="create"
 *   onSubmit={handleCreate}
 *   isLoading={isCreating}
 *   onCancel={() => router.back()}
 * />
 * ```
 */
export const CustomerForm = memo(function CustomerForm({
  initialData,
  onSubmit,
  onCancel,
  mode,
  isLoading = false,
}: CustomerFormProps) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    watch,
    setValue,
  } = useCustomerForm({
    mode,
    initialData: initialData || null,
    onSubmit,
    onSuccess: () => {
      logger.debug("Customer form submitted successfully", { mode });
    },
    onError: (error) => {
      logger.error("Customer form submission error", new Error(error), { 
        context: "CustomerForm", 
        mode 
      });
    },
  });

  const idProofType = watch("id_proof_type");
  const idProofFrontUrl = watch("id_proof_front_url");
  const idProofBackUrl = watch("id_proof_back_url");

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Basic Information */}
      <Card className="p-4 rounded-xl space-y-4">
        <h2 className="text-lg font-semibold text-gray-900">Basic Information</h2>

        {/* Name */}
        <div className="space-y-2">
          <Label htmlFor="customer-name" className="text-sm text-gray-600">
            Name <span className="text-red-500">*</span>
          </Label>
          <Input
            id="customer-name"
            {...register("name")}
            placeholder="Enter customer name"
            className="h-14 text-base rounded-xl"
            aria-invalid={!!errors.name}
            aria-describedby={errors.name ? "customer-name-error" : undefined}
          />
          {errors.name && (
            <p id="customer-name-error" className="text-xs text-red-500 mt-1" role="alert">
              {errors.name.message}
            </p>
          )}
        </div>

        {/* Phone */}
        <div className="space-y-2">
          <Label htmlFor="customer-phone" className="text-sm text-gray-600">
            Phone Number <span className="text-red-500">*</span>
          </Label>
          <Input
            id="customer-phone"
            type="tel"
            {...register("phone")}
            placeholder="Enter 10-digit phone number"
            className="h-14 text-base rounded-xl"
            inputMode="numeric"
            maxLength={10}
            aria-invalid={!!errors.phone}
            aria-describedby={errors.phone ? "customer-phone-error" : undefined}
          />
          {errors.phone && (
            <p id="customer-phone-error" className="text-xs text-red-500 mt-1" role="alert">
              {errors.phone.message}
            </p>
          )}
        </div>

        {/* Email */}
        <div className="space-y-2">
          <Label htmlFor="customer-email" className="text-sm text-gray-600">
            Email (Optional)
          </Label>
          <Input
            id="customer-email"
            type="email"
            {...register("email")}
            placeholder="Enter email address"
            className="h-14 text-base rounded-xl"
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? "customer-email-error" : undefined}
          />
          {errors.email && (
            <p id="customer-email-error" className="text-xs text-red-500 mt-1" role="alert">
              {errors.email.message}
            </p>
          )}
        </div>

        {/* Address */}
        <div className="space-y-2">
          <Label htmlFor="customer-address" className="text-sm text-gray-600">
            Address (Optional)
          </Label>
          <Input
            id="customer-address"
            {...register("address")}
            placeholder="Enter address"
            className="h-14 text-base rounded-xl"
            aria-invalid={!!errors.address}
            aria-describedby={errors.address ? "customer-address-error" : undefined}
          />
          {errors.address && (
            <p id="customer-address-error" className="text-xs text-red-500 mt-1" role="alert">
              {errors.address.message}
            </p>
          )}
        </div>
      </Card>

      {/* ID Proof Information */}
      <Card className="p-4 rounded-xl space-y-4">
        <h2 className="text-lg font-semibold text-gray-900">ID Proof (Optional)</h2>

        {/* ID Proof Type */}
        <div className="space-y-2">
          <Label htmlFor="customer-id-proof-type" className="text-sm text-gray-600">
            ID Proof Type
          </Label>
          <Select
            id="customer-id-proof-type"
            value={idProofType || ""}
            onChange={(e) => setValue("id_proof_type", e.target.value as "aadhar" | "passport" | "voter" | "others" | "" || undefined)}
            className="h-14 text-base rounded-xl"
            aria-invalid={!!errors.id_proof_type}
            aria-describedby={errors.id_proof_type ? "customer-id-proof-type-error" : undefined}
          >
            <SelectItem value="">Select ID proof type</SelectItem>
            <SelectItem value="aadhar">Aadhar Card</SelectItem>
            <SelectItem value="passport">Passport</SelectItem>
            <SelectItem value="voter">Voter ID</SelectItem>
            <SelectItem value="others">Others</SelectItem>
          </Select>
          {errors.id_proof_type && (
            <p id="customer-id-proof-type-error" className="text-xs text-red-500 mt-1" role="alert">
              {errors.id_proof_type.message}
            </p>
          )}
        </div>

        {/* ID Proof Number */}
        <div className="space-y-2">
          <Label htmlFor="customer-id-proof-number" className="text-sm text-gray-600">
            ID Proof Number
          </Label>
          <Input
            id="customer-id-proof-number"
            {...register("id_proof_number")}
            placeholder="Enter ID proof number"
            className="h-14 text-base rounded-xl"
            aria-invalid={!!errors.id_proof_number}
            aria-describedby={errors.id_proof_number ? "customer-id-proof-number-error" : undefined}
          />
          {errors.id_proof_number && (
            <p id="customer-id-proof-number-error" className="text-xs text-red-500 mt-1" role="alert">
              {errors.id_proof_number.message}
            </p>
          )}
        </div>

        {/* ID Proof Images */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <IdProofUpload
            label="Front Side"
            currentUrl={idProofFrontUrl || ""}
            onUploadComplete={(url) => setValue("id_proof_front_url", url)}
            onRemove={() => setValue("id_proof_front_url", "")}
          />
          <IdProofUpload
            label="Back Side"
            currentUrl={idProofBackUrl || ""}
            onUploadComplete={(url) => setValue("id_proof_back_url", url)}
            onRemove={() => setValue("id_proof_back_url", "")}
          />
        </div>
      </Card>

      {/* Submit Buttons */}
      <div className="flex gap-4 pb-4">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          className="flex-1 h-14 text-base rounded-xl"
          disabled={isSubmitting || isLoading}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={isSubmitting || isLoading}
          className="flex-1 h-14 bg-sky-500 hover:bg-sky-600 text-white text-base font-semibold rounded-xl"
          aria-label={mode === "create" ? "Create customer" : "Save changes"}
        >
          {isSubmitting || isLoading 
            ? "Saving..." 
            : mode === "create" 
              ? "Save Customer" 
              : "Save Changes"}
        </Button>
      </div>
    </form>
  );
});
