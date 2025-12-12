// @ts-nocheck
// =====================================================
// PAYMENT TRANSACTION HOOKS
// =====================================================
// New transaction-based deposit and damage fee operations
// These replace the old boolean-based deposit tracking
// =====================================================

import { createClient } from "@/lib/supabase/client";
import { logger } from "@/lib/utils/logger";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

/**
 * Query hook to fetch all payment transactions for an order
 */
export function useOrderTransactions(orderId: string | undefined) {
    const supabase = createClient();

    return useQuery({
        queryKey: ["order-transactions", orderId],
        queryFn: async () => {
            if (!orderId) return [];

            const { data, error } = await supabase
                .from("order_payment_transactions")
                .select(`
          *,
          created_by_profile:profiles!created_by(
            full_name,
            username
          )
        `)
                .eq("order_id", orderId)
                .order("created_at", { ascending: false });

            if (error) throw error;
            return data || [];
        },
        enabled: !!orderId,
    });
}

/**
 * Mutation: Collect security deposit
 * Creates a transaction record and updates order balance
 */
export function useCollectDeposit() {
    const supabase = createClient();
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({
            orderId,
            amount,
            method,
            reference,
            notes,
        }: {
            orderId: string;
            amount: number;
            method?: string;
            reference?: string;
            notes?: string;
        }) => {
            // Validate amount
            if (amount <= 0) {
                throw new Error("Deposit amount must be greater than 0");
            }

            // Get current user
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) throw new Error("Not authenticated");

            // Insert transaction
            const { data: transaction, error: txError } = await supabase
                .from("order_payment_transactions")
                .insert({
                    order_id: orderId,
                    type: "deposit_collect",
                    amount,
                    method,
                    reference,
                    notes,
                    created_by: user.id,
                })
                .select()
                .single();

            if (txError) throw txError;

            // Recalculate order balances
            const { error: recalcError } = await supabase.rpc(
                "recalculate_order_balances",
                { p_order_id: orderId }
            );

            if (recalcError) {
                logger.error("Failed to recalculate balances", recalcError, { context: "useRecordPayment", transactionId: data?.id });
                // Don't throw - transaction was recorded successfully
            }

            // Update security_deposit_collected flag for backward compatibility
            await supabase
                .from("orders")
                .update({ security_deposit_collected: true })
                .eq("id", orderId);

            return transaction;
        },
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({ queryKey: ["order", variables.orderId] });
            queryClient.invalidateQueries({ queryKey: ["order-transactions", variables.orderId] });
            queryClient.invalidateQueries({ queryKey: ["orders"] });
            queryClient.invalidateQueries({ queryKey: ["orders-infinite"] });
        },
    });
}

/**
 * Mutation: Refund security deposit
 * Creates a refund transaction and updates balance
 */
export function useRefundDepositTransaction() {
    const supabase = createClient();
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({
            orderId,
            amount,
            method,
            reference,
            notes,
        }: {
            orderId: string;
            amount: number;
            method?: string;
            reference?: string;
            notes?: string;
        }) => {
            // Validate amount
            if (amount <= 0) {
                throw new Error("Refund amount must be greater than 0");
            }

            // Get current order and transactions to validate refund
            const { data: order, error: fetchError } = await supabase
                .from("orders")
                .select("security_deposit_amount, security_deposit_refunded_amount")
                .eq("id", orderId)
                .single();

            if (fetchError) throw fetchError;
            if (!order) throw new Error("Order not found");

            // Fetch all transactions to calculate accurate balance
            const { data: transactions, error: txFetchError } = await supabase
                .from("order_payment_transactions")
                .select("type, amount")
                .eq("order_id", orderId);

            if (txFetchError) throw txFetchError;

            // Calculate balance from transactions (more accurate than database field)
            let balance = 0;
            if (transactions && transactions.length > 0) {
                const totalCollected = transactions
                    .filter((t) => t.type === "deposit_collect")
                    .reduce((sum, t) => sum + (t.amount || 0), 0);

                const totalRefunded = transactions
                    .filter((t) => t.type === "deposit_refund")
                    .reduce((sum, t) => sum + (t.amount || 0), 0);

                balance = Math.max(0, totalCollected - totalRefunded);
            } else {
                // Fallback to order fields if no transactions
                const collected = order.security_deposit_amount || 0;
                const refunded = order.security_deposit_refunded_amount || 0;
                balance = Math.max(0, collected - refunded);
            }

            // Validate sufficient balance
            if (amount > balance + 0.01) {
                throw new Error(
                    `Cannot refund ₹${amount.toFixed(2)}. Current deposit balance is ₹${balance.toFixed(2)}`
                );
            }

            // Get current user
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) throw new Error("Not authenticated");

            // Insert refund transaction
            const { data: transaction, error: txError } = await supabase
                .from("order_payment_transactions")
                .insert({
                    order_id: orderId,
                    type: "deposit_refund",
                    amount,
                    method,
                    reference,
                    notes,
                    created_by: user.id,
                })
                .select()
                .single();

            if (txError) throw txError;

            // Recalculate order balances
            await supabase.rpc("recalculate_order_balances", {
                p_order_id: orderId,
            });

            // Update legacy fields for backward compatibility
            const { data: updatedOrder } = await supabase
                .from("orders")
                .select("deposit_balance")
                .eq("id", orderId)
                .single();

            const isFullyRefunded = (updatedOrder?.deposit_balance || 0) < 0.01;
            if (isFullyRefunded) {
                await supabase
                    .from("orders")
                    .update({
                        security_deposit_refunded: true,
                        security_deposit_refund_date: new Date().toISOString(),
                    })
                    .eq("id", orderId);
            }

            return transaction;
        },
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({ queryKey: ["order", variables.orderId] });
            queryClient.invalidateQueries({ queryKey: ["order-transactions", variables.orderId] });
            queryClient.invalidateQueries({ queryKey: ["orders"] });
            queryClient.invalidateQueries({ queryKey: ["orders-infinite"] });
        },
    });
}

/**
 * Mutation: Add damage fee to order
 * Creates a damage fee transaction (charge, not collection)
 */
export function useAddDamageFee() {
    const supabase = createClient();
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({
            orderId,
            amount,
            notes,
        }: {
            orderId: string;
            amount: number;
            notes?: string;
        }) => {
            if (amount <= 0) {
                throw new Error("Damage fee must be greater than 0");
            }

            // Get current user
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) throw new Error("Not authenticated");

            // Insert damage fee transaction
            const { data: transaction, error: txError } = await supabase
                .from("order_payment_transactions")
                .insert({
                    order_id: orderId,
                    type: "damage_fee",
                    amount,
                    notes,
                    created_by: user.id,
                })
                .select()
                .single();

            if (txError) throw txError;

            // Update damage_fee_total on order
            const { data: order } = await supabase
                .from("orders")
                .select("damage_fee_total")
                .eq("id", orderId)
                .single();

            const newTotal = (order?.damage_fee_total || 0) + amount;

            await supabase
                .from("orders")
                .update({ damage_fee_total: newTotal })
                .eq("id", orderId);

            // Recalculate balances
            await supabase.rpc("recalculate_order_balances", {
                p_order_id: orderId,
            });

            return transaction;
        },
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({ queryKey: ["order", variables.orderId] });
            queryClient.invalidateQueries({ queryKey: ["order-transactions", variables.orderId] });
            queryClient.invalidateQueries({ queryKey: ["orders"] });
            queryClient.invalidateQueries({ queryKey: ["orders-infinite"] });
        },
    });
}

/**
 * Mutation: Collect payment against damage fees
 * Records payment and reduces damage due balance
 */
export function useCollectDamageFee() {
    const supabase = createClient();
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({
            orderId,
            amount,
            method,
            reference,
            notes,
        }: {
            orderId: string;
            amount: number;
            method?: string;
            reference?: string;
            notes?: string;
        }) => {
            if (amount <= 0) {
                throw new Error("Collection amount must be greater than 0");
            }

            // Validate against damage due
            const { data: order } = await supabase
                .from("orders")
                .select("damage_fee_due, damage_fee_total")
                .eq("id", orderId)
                .single();

            const due = order?.damage_fee_due || 0;
            if (amount > due + 0.01) {
                throw new Error(
                    `Cannot collect ₹${amount}. Outstanding damage fee is ₹${due.toFixed(2)}`
                );
            }

            // Get current user
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) throw new Error("Not authenticated");

            // Insert collection transaction
            const { data: transaction, error: txError } = await supabase
                .from("order_payment_transactions")
                .insert({
                    order_id: orderId,
                    type: "damage_collect",
                    amount,
                    method,
                    reference,
                    notes,
                    created_by: user.id,
                })
                .select()
                .single();

            if (txError) throw txError;

            // Recalculate balances
            await supabase.rpc("recalculate_order_balances", {
                p_order_id: orderId,
            });

            return transaction;
        },
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({ queryKey: ["order", variables.orderId] });
            queryClient.invalidateQueries({ queryKey: ["order-transactions", variables.orderId] });
            queryClient.invalidateQueries({ queryKey: ["orders"] });
            queryClient.invalidateQueries({ queryKey: ["orders-infinite"] });
        },
    });
}
