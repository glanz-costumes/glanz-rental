"use client";

import * as React from "react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils/cn";

interface SettingToggleProps {
    /** Unique ID for the toggle */
    id: string;
    /** Label text */
    label: string;
    /** Description text (shown below label) */
    description?: string;
    /** Whether the toggle is checked */
    checked: boolean;
    /** Callback when toggle changes */
    onCheckedChange: (checked: boolean) => void;
    /** Whether the toggle is disabled */
    disabled?: boolean;
    /** Custom switch color when checked (optional) */
    checkedColor?: "primary" | "destructive";
    /** Additional className */
    className?: string;
}

/**
 * Reusable setting toggle component for profile page
 * Clean, minimal design with label and optional description
 */
export function SettingToggle({
    id,
    label,
    description,
    checked,
    onCheckedChange,
    disabled = false,
    checkedColor = "primary",
    className,
}: SettingToggleProps) {
    const switchColorClass = checkedColor === "destructive"
        ? "data-[state=checked]:bg-red-500"
        : "data-[state=checked]:bg-[#273492]";

    return (
        <div
            className={cn(
                "flex items-center justify-between py-3 px-1",
                className
            )}
        >
            <div className="space-y-0.5 flex-1 pr-4">
                <Label
                    htmlFor={id}
                    className="text-sm font-medium text-gray-900 cursor-pointer"
                >
                    {label}
                </Label>
                {description && (
                    <p className="text-xs text-gray-500">
                        {description}
                    </p>
                )}
            </div>
            <Switch
                id={id}
                checked={checked}
                onCheckedChange={onCheckedChange}
                disabled={disabled}
                className={switchColorClass}
            />
        </div>
    );
}
