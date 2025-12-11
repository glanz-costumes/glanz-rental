"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  Edit2,
  PhoneCall,
  MapPin,
  CreditCard,
  Clock,
  ToggleLeft,
  ToggleRight,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { useCustomer, useCustomerOrders, useUpdateCustomer } from "@/lib/queries/customers";
import { useToast } from "@/components/ui/toast";
import { logger } from "@/lib/utils/logger";
import { handleApiError } from "@/lib/utils/error-handler";
import { formatDate, formatCurrency } from "@/lib/utils/date";
import { calculateCustomerStats } from "@/domain/customers";
import { getProofTypeLabel } from "@/lib/utils/customer";
import { ImageLightbox } from "@/components/ui/image-lightbox";
import { PageNavbar } from "@/components/layout/page-navbar";
import { CustomerStats } from "@/components/customers/customer-stats";
import { CustomerOrderList } from "@/components/customers/customer-order-list";
import { CustomerForm } from "@/components/customers/customer-form";
import type { CustomerFormData } from "@/lib/types/customer";

export default function CustomerDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const customerId = params.id as string;
  const { showToast } = useToast();

  const { data: customer, isLoading: customerLoading } = useCustomer(customerId);
  const { data: orders, isLoading: ordersLoading } = useCustomerOrders(customerId);
  const updateCustomerMutation = useUpdateCustomer();

  const [isEditing, setIsEditing] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  const handleToggleActive = async (currentStatus: boolean) => {
    try {
      await updateCustomerMutation.mutateAsync({
        customerId,
        updates: {
          is_active: !currentStatus,
        },
      });
      showToast(
        `Customer ${!currentStatus ? "activated" : "deactivated"} successfully`,
        "success"
      );
    } catch (error: unknown) {
      const errorMessage = handleApiError(error, { operation: "updateCustomerStatus" });
      showToast(errorMessage, "error");
    }
  };

  const handleFormSubmit = async (data: CustomerFormData) => {
    try {
      await updateCustomerMutation.mutateAsync({
        customerId,
        updates: {
          name: data.name,
          phone: data.phone,
          address: data.address,
          id_proof_type: data.id_proof_type,
          id_proof_number: data.id_proof_number,
          id_proof_front_url: data.id_proof_front_url,
          id_proof_back_url: data.id_proof_back_url,
        },
      });
      showToast("Customer updated successfully", "success");
      setIsEditing(false);
    } catch (error: unknown) {
      logger.error("Error updating customer", error, { context: "EditCustomerPage", operation: "updateCustomer" });
      const errorMessage = handleApiError(error, { operation: "updateCustomer" });
      showToast(
        errorMessage.includes("unique") || errorMessage.includes("already exists")
          ? "Phone number already exists"
          : "Failed to update customer",
        "error"
      );
      throw error; // Re-throw for form to handle
    }
  };

  const handleCancel = () => {
    setIsEditing(false);
  };

  // getStatusBadge is now handled by CustomerOrderList component

  // Calculate customer stats using domain function
  const stats = calculateCustomerStats(orders);
  const { totalOrders, totalSpent, activeOrders, activeDeposits } = stats;

  if (customerLoading) {
    return (
      <div className="min-h-screen bg-[#f7f9fb] pb-24">
        <div className="bg-white border-b p-4 flex items-center gap-4 sticky top-0 z-10">
          <Skeleton className="h-6 w-6 rounded" />
          <Skeleton className="h-8 w-48 rounded" />
        </div>
        <div className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto">
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-48 rounded-xl" />
        </div>
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="min-h-screen bg-[#f7f9fb] pb-24">
        <PageNavbar title="Customer Not Found" backHref="/customers" />
        <div className="p-4 md:p-6 max-w-7xl mx-auto">
          <Card className="p-8 text-center">
            <p className="text-gray-500">Customer not found</p>
            <Link href="/customers">
              <Button variant="outline" className="mt-4">Back to Customers</Button>
            </Link>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f9fb] pb-24">
      {/* Modern Professional Navbar */}
      <PageNavbar
        title={customer.name || "Customer"}
        subtitle={customer.customer_number || undefined}
        backHref="/customers"
        actions={
          !isEditing && (
            <button
              onClick={() => setIsEditing(true)}
              className="flex items-center justify-center w-9 h-9 rounded-lg hover:bg-[#273492]/10 active:bg-[#273492]/20 transition-colors text-[#273492] hover:text-[#1f2a7a]"
              aria-label="Edit customer"
            >
              <Edit2 className="h-4 w-4" />
            </button>
          )
        }
      />

      <div className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto">
        {/* Stats Cards Row - Desktop Only */}
        <div className="hidden md:block">
          <CustomerStats orders={orders} isLoading={ordersLoading} />
        </div>

        {/* Main Content Grid - Desktop: 2 columns, Mobile: 1 column */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column - Customer Information (Desktop: 2/3 width, Mobile: full) */}
          <div className="lg:col-span-2 space-y-6">
            {/* Customer Information Card - Modern Design */}
            <Card className="p-6 md:p-8 rounded-xl border border-gray-200 shadow-sm bg-white">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-xl font-bold text-gray-900 mb-1">Customer Information</h2>
                  <p className="text-sm text-gray-500">Personal details and identification</p>
                </div>
                {/* Edit/Cancel buttons are now handled by CustomerForm component */}
              </div>

              {isEditing ? (
                <CustomerForm
                  mode="edit"
                  initialData={customer}
                  onSubmit={handleFormSubmit}
                  onCancel={handleCancel}
                  isLoading={updateCustomerMutation.isPending}
                />
              ) : (
                <div className="space-y-6">
                  {/* Customer Header with Avatar */}
                  <div className="flex items-start justify-between pb-6 border-b border-gray-200">
                    <div className="flex items-start gap-4 flex-1">
                      <div className={`w-16 h-16 rounded-full flex items-center justify-center text-white text-2xl font-bold shadow-lg ${customer.is_active !== false
                        ? "bg-gradient-to-br from-[#273492] to-[#1f2a7a]"
                        : "bg-gradient-to-br from-gray-400 to-gray-500"
                        }`}>
                        {customer.name?.charAt(0).toUpperCase() || "C"}
                      </div>
                      <div className="flex-1">
                        <h3 className={`text-2xl font-bold mb-1 ${customer.is_active !== false ? "text-gray-900" : "text-gray-400"
                          }`}>
                          {customer.name}
                        </h3>
                        {customer.customer_number && (
                          <p className="text-sm font-mono text-[#273492] bg-[#273492]/10 px-2 py-1 rounded inline-block">
                            {customer.customer_number}
                          </p>
                        )}
                      </div>
                    </div>
                    {/* Active/Inactive Toggle */}
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-2">
                        <div className={`h-2 w-2 rounded-full ${customer.is_active !== false ? "bg-green-500" : "bg-gray-400"
                          } animate-pulse`} />
                        <span className={`text-xs font-semibold ${customer.is_active !== false ? "text-green-700" : "text-gray-500"
                          }`}>
                          {customer.is_active !== false ? "Active" : "Inactive"}
                        </span>
                      </div>
                      <button
                        onClick={() => handleToggleActive(customer.is_active !== false)}
                        disabled={updateCustomerMutation.isPending}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all shadow-sm hover:shadow-md active:scale-[0.97] ${customer.is_active !== false
                          ? "bg-green-50 text-green-700 border border-green-200 hover:bg-green-100"
                          : "bg-gray-100 text-gray-600 border border-gray-300 hover:bg-gray-200"
                          } disabled:opacity-50 disabled:cursor-not-allowed`}
                        title={customer.is_active !== false ? "Click to deactivate" : "Click to activate"}
                      >
                        {updateCustomerMutation.isPending ? (
                          <div className="animate-spin rounded-full h-3 w-3 border-2 border-current border-t-transparent" />
                        ) : customer.is_active !== false ? (
                          <>
                            <ToggleRight className="h-3.5 w-3.5" />
                            <span>Deactivate</span>
                          </>
                        ) : (
                          <>
                            <ToggleLeft className="h-3.5 w-3.5" />
                            <span>Activate</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                  {customer.is_active === false && (
                    <div className="mb-4 p-2.5 bg-red-50 border border-red-200 rounded-lg">
                      <p className="text-xs text-red-700 font-medium flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5" />
                        This customer account is inactive
                      </p>
                    </div>
                  )}

                  {/* Contact Information Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Phone */}
                    <div className="flex items-start gap-3 p-4 bg-gray-50 rounded-lg border border-gray-200">
                      <div className="p-2 bg-[#273492]/10 rounded-lg">
                        <PhoneCall className="h-5 w-5 text-[#273492]" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <Label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">
                          Phone Number
                        </Label>
                        <a
                          href={`tel:${customer.phone}`}
                          className="text-base font-semibold text-gray-900 hover:text-[#273492] transition-colors"
                        >
                          {customer.phone}
                        </a>
                      </div>
                    </div>

                    {/* Address */}
                    {customer.address && (
                      <div className="flex items-start gap-3 p-4 bg-gray-50 rounded-lg border border-gray-200">
                        <div className="p-2 bg-[#273492]/10 rounded-lg">
                          <MapPin className="h-5 w-5 text-[#273492]" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <Label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">
                            Address
                          </Label>
                          <p className="text-base text-gray-900 leading-relaxed">{customer.address}</p>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* ID Proof Section */}
                  {(customer.id_proof_type || customer.id_proof_number || customer.id_proof_front_url || customer.id_proof_back_url) && (
                    <div className="p-4 bg-gray-50 rounded-lg border border-gray-200">
                      <div className="flex items-center gap-3 mb-4">
                        <div className="p-2 bg-[#273492]/10 rounded-lg">
                          <CreditCard className="h-5 w-5 text-[#273492]" />
                        </div>
                        <Label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                          ID Proof
                        </Label>
                      </div>
                      <div className="space-y-3">
                        {customer.id_proof_type && (
                          <div>
                            <Badge variant="outline" className="text-sm">
                              {getProofTypeLabel(customer.id_proof_type)}
                            </Badge>
                          </div>
                        )}
                        {customer.id_proof_number && (
                          <p className="text-sm font-medium text-gray-700">{customer.id_proof_number}</p>
                        )}
                        {(customer.id_proof_front_url || customer.id_proof_back_url) && (
                          <div className="flex gap-3 mt-3">
                            {customer.id_proof_front_url && (
                              <div className="relative group">
                                <img
                                  src={customer.id_proof_front_url}
                                  alt="ID Front"
                                  className="w-32 h-40 object-cover rounded-lg border-2 border-gray-300 cursor-pointer hover:border-[#273492] transition-all hover:shadow-md"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedImage(customer.id_proof_front_url || null);
                                  }}
                                />
                                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 rounded-lg transition-colors flex items-center justify-center pointer-events-none">
                                  <span className="text-xs font-medium text-white opacity-0 group-hover:opacity-100 transition-opacity bg-black/50 px-2 py-1 rounded">
                                    View
                                  </span>
                                </div>
                              </div>
                            )}
                            {customer.id_proof_back_url && (
                              <div className="relative group">
                                <img
                                  src={customer.id_proof_back_url}
                                  alt="ID Back"
                                  className="w-32 h-40 object-cover rounded-lg border-2 border-gray-300 cursor-pointer hover:border-[#273492] transition-all hover:shadow-md"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedImage(customer.id_proof_back_url || null);
                                  }}
                                />
                                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 rounded-lg transition-colors flex items-center justify-center pointer-events-none">
                                  <span className="text-xs font-medium text-white opacity-0 group-hover:opacity-100 transition-opacity bg-black/50 px-2 py-1 rounded">
                                    View
                                  </span>
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Member Since */}
                  {customer.created_at && (
                    <div className="pt-4 border-t border-gray-200">
                      <div className="flex items-center gap-2 text-sm text-gray-600">
                        <Clock className="h-4 w-4" />
                        <span className="font-medium">Member since</span>
                        <span>{formatDate(customer.created_at, "dd MMM yyyy")}</span>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </Card>

            {/* Orders History Card - Using CustomerOrderList Component */}
            <CustomerOrderList 
              orders={orders} 
              isLoading={ordersLoading}
              customerId={customerId}
            />
          </div>

          {/* Right Column - Quick Stats (Desktop Only) */}
          <div className="lg:col-span-1 space-y-6">
            {/* Quick Stats Card */}
            <Card className="p-6 rounded-xl border border-gray-200 shadow-sm bg-white">
              <h3 className="text-lg font-bold text-gray-900 mb-4">Quick Stats</h3>
              <div className="space-y-4">
                <div className="flex items-center justify-between p-3 bg-blue-50 rounded-lg">
                  <span className="text-sm font-medium text-blue-700">Total Orders</span>
                  <span className="text-lg font-bold text-blue-900">{totalOrders}</span>
                </div>
                <div className="flex items-center justify-between p-3 bg-green-50 rounded-lg">
                  <span className="text-sm font-medium text-green-700">Total Spent</span>
                  <span className="text-lg font-bold text-green-900">{formatCurrency(totalSpent)}</span>
                </div>
                <div className="flex items-center justify-between p-3 bg-purple-50 rounded-lg">
                  <span className="text-sm font-medium text-purple-700">Active Rentals</span>
                  <span className="text-lg font-bold text-purple-900">{activeOrders}</span>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </div>

      {/* Image Lightbox for ID Proof Images */}
      <ImageLightbox
        imageUrl={selectedImage || ""}
        isOpen={!!selectedImage}
        onClose={() => setSelectedImage(null)}
        alt="ID Proof"
      />
    </div>
  );
}
