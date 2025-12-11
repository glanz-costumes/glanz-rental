"use client";

import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectItem } from "@/components/ui/select";
import {
    Shield,
    Plus,
    Minus,
    DollarSign,
    AlertCircle,
    CheckCircle,
    Clock,
    User,
} from "lucide-react";
import { Order } from "@/lib/types";
import { useToast } from "@/components/ui/toast";
import { handleApiError } from "@/lib/utils/error-handler";
import {
    useOrderTransactions,
    useCollectDeposit,
    useRefundDepositTransaction,
    useAddDamageFee,
    useCollectDamageFee,
} from "@/lib/queries/payment-transactions";
import {
    calculateDepositBalance,
    calculateDamageDue,
    canRefundDeposit,
    needsAdditionalCollection,
    getAmountToCollect,
    formatCurrency,
} from "@/lib/utils/order-calculations";
import { formatDateTime } from "@/lib/utils/date";

interface SecurityDepositManagerProps {
    order: Order;
}

export function SecurityDepositManager({ order }: SecurityDepositManagerProps) {
    const { showToast } = useToast();

    // Fetch transactions
    const { data: transactions = [], isLoading: transactionsLoading } =
        useOrderTransactions(order.id);

    // Mutations
    const collectDepositMutation = useCollectDeposit();
    const refundDepositMutation = useRefundDepositTransaction();
    const addDamageFeeMutation = useAddDamageFee();
    const collectDamageFeeMutation = useCollectDamageFee();

    // Dialog states
    const [collectDialogOpen, setCollectDialogOpen] = useState(false);
    const [refundDialogOpen, setRefundDialogOpen] = useState(false);
    const [damageDialogOpen, setDamageDialogOpen] = useState(false);
    const [collectDamageDialogOpen, setCollectDamageDialogOpen] = useState(false);

    // Form states
    const [collectAmount, setCollectAmount] = useState("");
    const [collectMethod, setCollectMethod] = useState("cash");
    const [collectReference, setCollectReference] = useState("");
    const [collectNotes, setCollectNotes] = useState("");

    const [refundAmount, setRefundAmount] = useState("");
    const [refundMethod, setRefundMethod] = useState("cash");
    const [refundReference, setRefundReference] = useState("");
    const [refundNotes, setRefundNotes] = useState("");

    const [damageAmount, setDamageAmount] = useState("");
    const [damageNotes, setDamageNotes] = useState("");

    const [damageCollectAmount, setDamageCollectAmount] = useState("");
    const [damageCollectMethod, setDamageCollectMethod] = useState("cash");
    const [damageCollectReference, setDamageCollectReference] = useState("");
    const [damageCollectNotes, setDamageCollectNotes] = useState("");

    // Calculate values
    const depositBalance = calculateDepositBalance(order, transactions);
    const damageDue = calculateDamageDue(order, transactions);
    const canRefund = canRefundDeposit(order);
    const needsCollection = needsAdditionalCollection(order);
    const amountToCollect = getAmountToCollect(order);

    const depositExpected = order.security_deposit_amount || 0;
    const depositsCollected = transactions
        .filter((t: any) => t.type === "deposit_collect")
        .reduce((sum: number, t: any) => sum + t.amount, 0);

    // Handlers
    const handleCollectDeposit = async () => {
        const amount = parseFloat(collectAmount);
        if (!amount || amount <= 0) {
            showToast("Please enter a valid amount", "error");
            return;
        }

        try {
            await collectDepositMutation.mutateAsync({
                orderId: order.id,
                amount,
                method: collectMethod,
                reference: collectReference || undefined,
                notes: collectNotes || undefined,
            });

            showToast(`Collected ${formatCurrency(amount)} successfully!`, "success");
            setCollectDialogOpen(false);
            // Reset form
            setCollectAmount("");
            setCollectReference("");
            setCollectNotes("");
        } catch (error: unknown) {
            const errorMessage = handleApiError(error, { operation: "collectDeposit" });
            showToast(errorMessage, "error");
        }
    };

    const handleRefundDeposit = async () => {
        const amount = parseFloat(refundAmount);
        if (!amount || amount <= 0) {
            showToast("Please enter a valid amount", "error");
            return;
        }

        try {
            await refundDepositMutation.mutateAsync({
                orderId: order.id,
                amount,
                method: refundMethod,
                reference: refundReference || undefined,
                notes: refundNotes || undefined,
            });

            showToast(`Refunded ${formatCurrency(amount)} successfully!`, "success");
            setRefundDialogOpen(false);
            // Reset form
            setRefundAmount("");
            setRefundReference("");
            setRefundNotes("");
        } catch (error: unknown) {
            const errorMessage = handleApiError(error, { operation: "refundDeposit" });
            showToast(errorMessage, "error");
        }
    };

    const handleAddDamageFee = async () => {
        const amount = parseFloat(damageAmount);
        if (!amount || amount <= 0) {
            showToast("Please enter a valid amount", "error");
            return;
        }

        try {
            await addDamageFeeMutation.mutateAsync({
                orderId: order.id,
                amount,
                notes: damageNotes || undefined,
            });

            showToast(`Added damage fee of ${formatCurrency(amount)}`, "success");
            setDamageDialogOpen(false);
            // Reset form
            setDamageAmount("");
            setDamageNotes("");
        } catch (error: unknown) {
            const errorMessage = handleApiError(error, { operation: "addDamageFee" });
            showToast(errorMessage, "error");
        }
    };

    const handleCollectDamageFee = async () => {
        const amount = parseFloat(damageCollectAmount);
        if (!amount || amount <= 0) {
            showToast("Please enter a valid amount", "error");
            return;
        }

        try {
            await collectDamageFeeMutation.mutateAsync({
                orderId: order.id,
                amount,
                method: damageCollectMethod,
                reference: damageCollectReference || undefined,
                notes: damageCollectNotes || undefined,
            });

            showToast(
                `Collected ${formatCurrency(amount)} against damage fees!`,
                "success"
            );
            setCollectDamageDialogOpen(false);
            // Reset form
            setDamageCollectAmount("");
            setDamageCollectReference("");
            setDamageCollectNotes("");
        } catch (error: unknown) {
            const errorMessage = handleApiError(error, { operation: "collectDamagePayment" });
            showToast(errorMessage, "error");
        }
    };

    return (
        <Card className="p-6 bg-white/80 backdrop-blur-sm border border-gray-200/60 shadow-lg rounded-xl">
            <h3 className="text-lg font-bold text-gray-900 mb-5 flex items-center gap-2">
                <Shield className="h-5 w-5 text-[#273492]" />
                Security Deposit & Payments
            </h3>

            {/* Deposit Overview */}
            <div className="space-y-4">
                {/* Expected Deposit */}
                {depositExpected > 0 && (
                    <div className="flex items-center justify-between py-2 border-b border-gray-200">
                        <span className="text-sm text-gray-600">Expected Deposit</span>
                        <span className="text-sm font-bold text-gray-900">
                            {formatCurrency(depositExpected)}
                        </span>
                    </div>
                )}

                {/* Current Balance */}
                {depositsCollected > 0 && (
                    <div className="flex items-center justify-between py-2 px-4 bg-blue-50 rounded-lg border border-blue-200">
                        <span className="text-sm font-semibold text-blue-900">
                            Current Deposit Balance
                        </span>
                        <span className="text-xl font-bold text-blue-600">
                            {formatCurrency(depositBalance)}
                        </span>
                    </div>
                )}

                {/* Damage Fees */}
                {(order.damage_fee_total || 0) > 0 && (
                    <div className="space-y-2">
                        <div className="flex items-center justify-between py-2">
                            <span className="text-sm text-gray-600">Total Damage Fees</span>
                            <span className="text-sm font-bold text-red-600">
                                {formatCurrency(order.damage_fee_total || 0)}
                            </span>
                        </div>
                        {damageDue > 0.01 && (
                            <div className="flex items-center justify-between py-2 px-4 bg-red-50 rounded-lg border border-red-200">
                                <span className="text-sm font-semibold text-red-900 flex items-center gap-2">
                                    <AlertCircle className="h-4 w-4" />
                                    Outstanding Damage Fees
                                </span>
                                <span className="text-xl font-bold text-red-600">
                                    {formatCurrency(damageDue)}
                                </span>
                            </div>
                        )}
                    </div>
                )}

                {/* Action Buttons */}
                <div className="flex flex-wrap gap-2 pt-2">
                    {/* Collect Deposit */}
                    {depositExpected > depositsCollected && (
                        <Button
                            onClick={() => setCollectDialogOpen(true)}
                            className="bg-green-600 hover:bg-green-700 text-white"
                            disabled={collectDepositMutation.isPending}
                        >
                            <Plus className="h-4 w-4 mr-2" />
                            Collect Deposit
                        </Button>
                    )}

                    {/* Refund */}
                    {canRefund && depositBalance > 0.01 && (
                        <Button
                            onClick={() => {
                                setRefundAmount(depositBalance.toFixed(2));
                                setRefundDialogOpen(true);
                            }}
                            className="bg-blue-600 hover:bg-blue-700 text-white"
                            disabled={refundDepositMutation.isPending}
                        >
                            <Minus className="h-4 w-4 mr-2" />
                            Refund Deposit
                        </Button>
                    )}

                    {/* Add Damage Fee */}
                    <Button
                        onClick={() => setDamageDialogOpen(true)}
                        variant="outline"
                        className="border-red-600 text-red-600 hover:bg-red-50"
                        disabled={addDamageFeeMutation.isPending}
                    >
                        <AlertCircle className="h-4 w-4 mr-2" />
                        Add Damage Fee
                    </Button>

                    {/* Collect Damage Payment */}
                    {damageDue > 0.01 && (
                        <Button
                            onClick={() => {
                                setDamageCollectAmount(damageDue.toFixed(2));
                                setCollectDamageDialogOpen(true);
                            }}
                            className="bg-orange-600 hover:bg-orange-700 text-white"
                            disabled={collectDamageFeeMutation.isPending}
                        >
                            <DollarSign className="h-4 w-4 mr-2" />
                            Collect Damage Payment
                        </Button>
                    )}
                </div>

                {/* Transaction History */}
                {transactions.length > 0 && (
                    <div className="mt-6 border-t border-gray-200 pt-4">
                        <h4 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                            <Clock className="h-4 w-4" />
                            Transaction History
                        </h4>
                        <div className="space-y-2 max-h-64 overflow-y-auto">
                            {transactions.map((tx: any) => (
                                <div
                                    key={tx.id}
                                    className="flex items-center justify-between p-3 bg-gray-50 rounded-lg text-xs"
                                >
                                    <div className="flex-1">
                                        <div className="flex items-center gap-2 mb-1">
                                            <Badge
                                                variant={
                                                    tx.type.includes("collect") ? "default" : "secondary"
                                                }
                                                className="text-xs"
                                            >
                                                {tx.type.replace("_", " ").toUpperCase()}
                                            </Badge>
                                            {tx.method && (
                                                <span className="text-gray-500">via {tx.method}</span>
                                            )}
                                        </div>
                                        <div className="text-gray-600">
                                            {formatDateTime(tx.created_at)}
                                            {tx.created_by_profile && (
                                                <span className="ml-2 flex items-center gap-1 inline-flex">
                                                    <User className="h-3 w-3" />
                                                    {tx.created_by_profile.full_name}
                                                </span>
                                            )}
                                        </div>
                                        {tx.notes && (
                                            <div className="text-gray-500 mt-1">
                                                Note: {tx.notes}
                                            </div>
                                        )}
                                        {tx.reference && (
                                            <div className="text-gray-500">Ref: {tx.reference}</div>
                                        )}
                                    </div>
                                    <div
                                        className={`text-sm font-bold ${tx.type.includes("refund") || tx.type.includes("fee")
                                            ? "text-red-600"
                                            : "text-green-600"
                                            }`}
                                    >
                                        {tx.type.includes("refund") || tx.type.includes("fee")
                                            ? "-"
                                            : "+"}
                                        {formatCurrency(tx.amount)}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {transactionsLoading && (
                    <div className="text-center py-4 text-gray-500">
                        Loading transactions...
                    </div>
                )}
            </div>

            {/* Dialogs */}
            {/* Collect Deposit Dialog */}
            <Dialog open={collectDialogOpen} onOpenChange={setCollectDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Collect Security Deposit</DialogTitle>
                        <DialogDescription>
                            Record deposit payment from customer
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <div>
                            <Label htmlFor="collectAmount">Amount</Label>
                            <Input
                                id="collectAmount"
                                type="number"
                                step="0.01"
                                placeholder="Enter amount"
                                value={collectAmount}
                                onChange={(e) => setCollectAmount(e.target.value)}
                            />
                        </div>
                        <div>
                            <Label htmlFor="collectMethod">Payment Method</Label>
                            <Select value={collectMethod} onChange={(e) => setCollectMethod(e.target.value)}>
                                <SelectItem value="cash">Cash</SelectItem>
                                <SelectItem value="upi">UPI</SelectItem>
                                <SelectItem value="card">Card</SelectItem>
                                <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                                <SelectItem value="other">Other</SelectItem>
                            </Select>
                        </div>
                        <div>
                            <Label htmlFor="collectReference">
                                Reference (Optional)
                            </Label>
                            <Input
                                id="collectReference"
                                placeholder="Receipt number, UPI ID, etc."
                                value={collectReference}
                                onChange={(e) => setCollectReference(e.target.value)}
                            />
                        </div>
                        <div>
                            <Label htmlFor="collectNotes">Notes (Optional)</Label>
                            <Textarea
                                id="collectNotes"
                                placeholder="Additional notes"
                                value={collectNotes}
                                onChange={(e) => setCollectNotes(e.target.value)}
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button
                            variant="outline"
                            onClick={() => setCollectDialogOpen(false)}
                        >
                            Cancel
                        </Button>
                        <Button
                            onClick={handleCollectDeposit}
                            disabled={collectDepositMutation.isPending}
                        >
                            {collectDepositMutation.isPending ? "Processing..." : "Collect"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Refund Deposit Dialog */}
            <Dialog open={refundDialogOpen} onOpenChange={setRefundDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Refund Security Deposit</DialogTitle>
                        <DialogDescription>
                            Process refund to customer (Balance: {formatCurrency(depositBalance)})
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <div>
                            <Label htmlFor="refundAmount">Amount</Label>
                            <Input
                                id="refundAmount"
                                type="number"
                                step="0.01"
                                placeholder="Enter amount"
                                value={refundAmount}
                                onChange={(e) => setRefundAmount(e.target.value)}
                            />
                        </div>
                        <div>
                            <Label htmlFor="refundMethod">Refund Method</Label>
                            <Select value={refundMethod} onChange={(e) => setRefundMethod(e.target.value)}>
                                <SelectItem value="cash">Cash</SelectItem>
                                <SelectItem value="upi">UPI</SelectItem>
                                <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                                <SelectItem value="other">Other</SelectItem>
                            </Select>
                        </div>
                        <div>
                            <Label htmlFor="refundReference">Reference (Optional)</Label>
                            <Input
                                id="refundReference"
                                placeholder="Transaction ID, etc."
                                value={refundReference}
                                onChange={(e) => setRefundReference(e.target.value)}
                            />
                        </div>
                        <div>
                            <Label htmlFor="refundNotes">Notes (Optional)</Label>
                            <Textarea
                                id="refundNotes"
                                placeholder="Additional notes"
                                value={refundNotes}
                                onChange={(e) => setRefundNotes(e.target.value)}
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button
                            variant="outline"
                            onClick={() => setRefundDialogOpen(false)}
                        >
                            Cancel
                        </Button>
                        <Button
                            onClick={handleRefundDeposit}
                            disabled={refundDepositMutation.isPending}
                            className="bg-blue-600 hover:bg-blue-700"
                        >
                            {refundDepositMutation.isPending ? "Processing..." : "Refund"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Add Damage Fee Dialog */}
            <Dialog open={damageDialogOpen} onOpenChange={setDamageDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Add Damage Fee</DialogTitle>
                        <DialogDescription>
                            Record damage charge to this order
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <div>
                            <Label htmlFor="damageAmount">Damage Amount</Label>
                            <Input
                                id="damageAmount"
                                type="number"
                                step="0.01"
                                placeholder="Enter amount"
                                value={damageAmount}
                                onChange={(e) => setDamageAmount(e.target.value)}
                            />
                        </div>
                        <div>
                            <Label htmlFor="damageNotes">Damage Description</Label>
                            <Textarea
                                id="damageNotes"
                                placeholder="Describe the damage"
                                value={damageNotes}
                                onChange={(e) => setDamageNotes(e.target.value)}
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button
                            variant="outline"
                            onClick={() => setDamageDialogOpen(false)}
                        >
                            Cancel
                        </Button>
                        <Button
                            onClick={handleAddDamageFee}
                            disabled={addDamageFeeMutation.isPending}
                            className="bg-red-600 hover:bg-red-700"
                        >
                            {addDamageFeeMutation.isPending ? "Adding..." : "Add Damage Fee"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Collect Damage Payment Dialog */}
            <Dialog
                open={collectDamageDialogOpen}
                onOpenChange={setCollectDamageDialogOpen}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Collect Damage Payment</DialogTitle>
                        <DialogDescription>
                            Collect payment against damage fees (Due: {formatCurrency(damageDue)})
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <div>
                            <Label htmlFor="damageCollectAmount">Amount</Label>
                            <Input
                                id="damageCollectAmount"
                                type="number"
                                step="0.01"
                                placeholder="Enter amount"
                                value={damageCollectAmount}
                                onChange={(e) => setDamageCollectAmount(e.target.value)}
                            />
                        </div>
                        <div>
                            <Label htmlFor="damageCollectMethod">Payment Method</Label>
                            <Select
                                value={damageCollectMethod}
                                onChange={(e) => setDamageCollectMethod(e.target.value)}
                            >
                                <SelectItem value="cash">Cash</SelectItem>
                                <SelectItem value="upi">UPI</SelectItem>
                                <SelectItem value="card">Card</SelectItem>
                                <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                                <SelectItem value="other">Other</SelectItem>
                            </Select>
                        </div>
                        <div>
                            <Label htmlFor="damageCollectReference">
                                Reference (Optional)
                            </Label>
                            <Input
                                id="damageCollectReference"
                                placeholder="Receipt number, UPI ID, etc."
                                value={damageCollectReference}
                                onChange={(e) => setDamageCollectReference(e.target.value)}
                            />
                        </div>
                        <div>
                            <Label htmlFor="damageCollectNotes">Notes (Optional)</Label>
                            <Textarea
                                id="damageCollectNotes"
                                placeholder="Additional notes"
                                value={damageCollectNotes}
                                onChange={(e) => setDamageCollectNotes(e.target.value)}
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button
                            variant="outline"
                            onClick={() => setCollectDamageDialogOpen(false)}
                        >
                            Cancel
                        </Button>
                        <Button
                            onClick={handleCollectDamageFee}
                            disabled={collectDamageFeeMutation.isPending}
                            className="bg-orange-600 hover:bg-orange-700"
                        >
                            {collectDamageFeeMutation.isPending
                                ? "Processing..."
                                : "Collect Payment"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </Card>
    );
}
