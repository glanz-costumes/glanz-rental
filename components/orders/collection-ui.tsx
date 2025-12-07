"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatCurrency } from "@/lib/utils/date";

interface CollectionUIProps {
    orderId: string;
    totalToCollect: number;
    alreadyCollected: number;
    onCollect: (amount: number) => Promise<void>;
}

export function CollectionUI({
    orderId,
    totalToCollect,
    alreadyCollected,
    onCollect,
}: CollectionUIProps) {
    const [collectAmount, setCollectAmount] = useState("");
    const [isCollecting, setIsCollecting] = useState(false);

    const remaining = totalToCollect - alreadyCollected;

    if (remaining <= 0) return null;

    const handleCollect = async () => {
        const amount = parseFloat(collectAmount || remaining.toString());

        if (isNaN(amount) || amount <= 0) {
            alert("Please enter a valid amount");
            return;
        }

        if (amount > remaining) {
            alert(`Amount cannot exceed ₹${remaining.toFixed(2)}`);
            return;
        }

        if (!confirm(`Collect ${formatCurrency(amount)}?`)) return;

        setIsCollecting(true);
        try {
            await onCollect(amount);
            setCollectAmount("");
        } finally {
            setIsCollecting(false);
        }
    };

    return (
        <div className="mt-3 p-4 bg-gradient-to-br from-red-50 to-orange-50 border-2 border-red-300 rounded-xl space-y-3 shadow-sm">
            <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-gray-900">💰 Collect Outstanding Amount</span>
            </div>

            {alreadyCollected > 0 && (
                <div className="flex items-center justify-between py-2 px-3 bg-green-50 border border-green-200 rounded-lg">
                    <span className="text-xs font-medium text-green-700">✓ Already Collected</span>
                    <span className="text-sm font-bold text-green-700">{formatCurrency(alreadyCollected)}</span>
                </div>
            )}

            <div className="space-y-2">
                <Label className="text-xs font-semibold text-gray-700">Enter Amount to Collect</Label>
                <div className="flex gap-2">
                    <Input
                        type="number"
                        value={collectAmount}
                        onChange={(e) => setCollectAmount(e.target.value)}
                        placeholder={`₹${remaining.toFixed(2)} (Remaining)`}
                        className="flex-1 h-11 text-base font-semibold border-2 border-red-300 focus:border-red-500 focus:ring-red-500"
                        step="0.01"
                        min="0"
                        max={remaining}
                        disabled={isCollecting}
                    />
                    <Button
                        onClick={handleCollect}
                        disabled={isCollecting}
                        className="h-11 px-6 bg-gradient-to-r from-red-600 to-orange-600 hover:from-red-700 hover:to-orange-700 text-white font-bold rounded-lg shadow-lg hover:shadow-xl transition-all duration-200"
                    >
                        {isCollecting ? "Collecting..." : "Collect"}
                    </Button>
                </div>
                <p className="text-xs text-gray-600">
                    Remaining to collect: <span className="font-bold text-red-600">{formatCurrency(remaining)}</span>
                </p>
            </div>
        </div>
    );
}
