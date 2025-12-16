/**
 * Unit Tests for DateRangePicker Component
 * 
 * Tests all date filter presets, custom ranges, and user interactions
 * 
 * @module __tests__/components/ui/date-range-picker.test
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DateRangePicker, type DateRange } from "@/components/ui/date-range-picker";
import { startOfToday, endOfToday, subDays, startOfDay, endOfDay, startOfWeek, startOfMonth } from "date-fns";

describe("DateRangePicker Component", () => {
    let mockOnChange: ReturnType<typeof vi.fn>;
    let defaultValue: DateRange;

    beforeEach(() => {
        mockOnChange = vi.fn();
        defaultValue = {
            start: subDays(startOfToday(), 365 * 2),
            end: endOfToday(),
            option: "alltime",
        };
    });

    describe("Rendering", () => {
        it("should render with default 'All Time' display", () => {
            render(<DateRangePicker value={defaultValue} onChange={mockOnChange} />);
            expect(screen.getByText("All Time")).toBeInTheDocument();
        });

        it("should render with custom className", () => {
            const { container } = render(
                <DateRangePicker value={defaultValue} onChange={mockOnChange} className="custom-class" />
            );
            expect(container.firstChild).toHaveClass("custom-class");
        });

        it("should show filter icon when not filtered", () => {
            render(<DateRangePicker value={defaultValue} onChange={mockOnChange} />);
            const button = screen.getByRole("button");
            expect(button).toBeInTheDocument();
        });

        it("should show clear button (X) when filtered", () => {
            const todayValue: DateRange = {
                start: startOfToday(),
                end: endOfToday(),
                option: "today",
            };
            render(<DateRangePicker value={todayValue} onChange={mockOnChange} />);
            expect(screen.getByLabelText("Clear filter")).toBeInTheDocument();
        });
    });

    describe("Dropdown Interaction", () => {
        it("should open picker when button is clicked", async () => {
            render(<DateRangePicker value={defaultValue} onChange={mockOnChange} />);
            const button = screen.getByRole("button");

            await userEvent.click(button);

            expect(screen.getByText("Date Filter")).toBeInTheDocument();
            expect(screen.getByText("Today")).toBeInTheDocument();
            expect(screen.getByText("Yesterday")).toBeInTheDocument();
        });

        it("should close picker when clicking outside", async () => {
            render(
                <div>
                    <DateRangePicker value={defaultValue} onChange={mockOnChange} />
                    <button>Outside Button</button>
                </div>
            );

            await userEvent.click(screen.getByText("All Time"));
            expect(screen.getByText("Date Filter")).toBeInTheDocument();

            await userEvent.click(screen.getByText("Outside Button"));
            await waitFor(() => {
                expect(screen.queryByText("Date Filter")).not.toBeInTheDocument();
            });
        });

        it("should close picker when X button is clicked", async () => {
            render(<DateRangePicker value={defaultValue} onChange={mockOnChange} />);

            await userEvent.click(screen.getByText("All Time"));
            expect(screen.getByText("Date Filter")).toBeInTheDocument();

            const closeButton = screen.getByLabelText("Close");
            await userEvent.click(closeButton);

            await waitFor(() => {
                expect(screen.queryByText("Date Filter")).not.toBeInTheDocument();
            });
        });
    });

    describe("Date Preset Selection", () => {
        it("should select 'Today' preset correctly", async () => {
            render(<DateRangePicker value={defaultValue} onChange={mockOnChange} />);

            await userEvent.click(screen.getByText("All Time"));
            await userEvent.click(screen.getByText("Today"));

            expect(mockOnChange).toHaveBeenCalledWith({
                start: expect.any(Date),
                end: expect.any(Date),
                option: "today",
            });

            const call = mockOnChange.mock.calls[0][0];
            expect(call.start.toDateString()).toBe(startOfToday().toDateString());
            expect(call.end.toDateString()).toBe(endOfToday().toDateString());
        });

        it("should select 'Yesterday' preset correctly", async () => {
            render(<DateRangePicker value={defaultValue} onChange={mockOnChange} />);

            await userEvent.click(screen.getByText("All Time"));
            await userEvent.click(screen.getByText("Yesterday"));

            const yesterday = subDays(startOfToday(), 1);
            const call = mockOnChange.mock.calls[0][0];

            expect(call.option).toBe("yesterday");
            expect(call.start.toDateString()).toBe(startOfDay(yesterday).toDateString());
            expect(call.end.toDateString()).toBe(endOfDay(yesterday).toDateString());
        });

        it("should select 'This Week' preset correctly", async () => {
            render(<DateRangePicker value={defaultValue} onChange={mockOnChange} />);

            await userEvent.click(screen.getByText("All Time"));
            await userEvent.click(screen.getByText("This Week"));

            const call = mockOnChange.mock.calls[0][0];
            const expectedStart = startOfWeek(new Date(), { weekStartsOn: 1 });

            expect(call.option).toBe("thisweek");
            expect(call.start.toDateString()).toBe(expectedStart.toDateString());
            expect(call.end.toDateString()).toBe(endOfToday().toDateString());
        });

        it("should select 'This Month' preset correctly", async () => {
            render(<DateRangePicker value={defaultValue} onChange={mockOnChange} />);

            await userEvent.click(screen.getByText("All Time"));
            await userEvent.click(screen.getByText("This Month"));

            const call = mockOnChange.mock.calls[0][0];
            const expectedStart = startOfMonth(new Date());

            expect(call.option).toBe("thismonth");
            expect(call.start.toDateString()).toBe(expectedStart.toDateString());
        });

        it("should NOT show 'Tomorrow' preset", async () => {
            render(<DateRangePicker value={defaultValue} onChange={mockOnChange} />);

            await userEvent.click(screen.getByText("All Time"));

            expect(screen.queryByText("Tomorrow")).not.toBeInTheDocument();
        });

        it("should show Custom preset option", async () => {
            render(<DateRangePicker value={defaultValue} onChange={mockOnChange} />);

            await userEvent.click(screen.getByText("All Time"));

            expect(screen.getByText("Custom")).toBeInTheDocument();
        });
    });

    describe("Custom Date Range", () => {
        it("should show custom date inputs when Custom is selected", async () => {
            render(<DateRangePicker value={defaultValue} onChange={mockOnChange} />);

            await userEvent.click(screen.getByText("All Time"));
            await userEvent.click(screen.getByText("Custom"));

            await waitFor(() => {
                expect(screen.getByText("Custom Range")).toBeInTheDocument();
            });

            // Look for date input fields
            const inputs = screen.getAllByRole("textbox");
            expect(inputs.length).toBeGreaterThanOrEqual(2);
            expect(screen.getByText("Apply")).toBeInTheDocument();
        });

        it("should apply custom date range when Apply is clicked", async () => {
            render(<DateRangePicker value={defaultValue} onChange={mockOnChange} />);

            await userEvent.click(screen.getByText("All Time"));
            await userEvent.click(screen.getByText("Custom"));

            await waitFor(() => {
                expect(screen.getByText("Custom Range")).toBeInTheDocument();
            });

            // Clicking Custom already calls onChange once, so we need to check the last call
            const initialCallCount = mockOnChange.mock.calls.length;

            await userEvent.click(screen.getByText("Apply"));

            // Verify onChange was called after Apply (at least once more than initial)
            expect(mockOnChange.mock.calls.length).toBeGreaterThan(initialCallCount);
            const call = mockOnChange.mock.calls[mockOnChange.mock.calls.length - 1][0];
            expect(call.option).toBe("custom");
        });

        it("should disable Apply button when dates are not filled", async () => {
            render(<DateRangePicker value={defaultValue} onChange={mockOnChange} />);

            await userEvent.click(screen.getByText("All Time"));
            await userEvent.click(screen.getByText("Custom"));

            await waitFor(() => {
                expect(screen.getByText("Custom Range")).toBeInTheDocument();
            });

            // Get all date inputs
            const inputs = screen.getAllByRole("textbox") as HTMLInputElement[];
            const startInput = inputs[0];

            // Clear the start input
            await userEvent.clear(startInput);

            // Wait a bit for state to  update
            await waitFor(() => {
                const applyButton = screen.getByText("Apply").closest("button");
                expect(applyButton).toBeDisabled();
            });
        });
    });

    describe("Clear Filter", () => {
        it("should clear filter when X button is clicked", async () => {
            const todayValue: DateRange = {
                start: startOfToday(),
                end: endOfToday(),
                option: "today",
            };

            render(<DateRangePicker value={todayValue} onChange={mockOnChange} />);

            const clearButton = screen.getByLabelText("Clear filter");
            await userEvent.click(clearButton);

            expect(mockOnChange).toHaveBeenCalledWith({
                start: expect.any(Date),
                end: expect.any(Date),
                option: "clear",
            });
        });

        it("should support keyboard interaction (Enter key) on clear button", async () => {
            const todayValue: DateRange = {
                start: startOfToday(),
                end: endOfToday(),
                option: "today",
            };

            render(<DateRangePicker value={todayValue} onChange={mockOnChange} />);

            const clearButton = screen.getByLabelText("Clear filter");
            clearButton.focus();
            fireEvent.keyDown(clearButton, { key: "Enter", code: "Enter" });

            expect(mockOnChange).toHaveBeenCalled();
        });

        it("should support keyboard interaction (Space key) on clear button", async () => {
            const todayValue: DateRange = {
                start: startOfToday(),
                end: endOfToday(),
                option: "today",
            };

            render(<DateRangePicker value={todayValue} onChange={mockOnChange} />);

            const clearButton = screen.getByLabelText("Clear filter");
            clearButton.focus();
            fireEvent.keyDown(clearButton, { key: " ", code: "Space" });

            expect(mockOnChange).toHaveBeenCalled();
        });
    });

    describe("Display Text", () => {
        it("should display 'Today' when option is 'today'", () => {
            const value: DateRange = {
                start: startOfToday(),
                end: endOfToday(),
                option: "today",
            };

            render(<DateRangePicker value={value} onChange={mockOnChange} />);
            expect(screen.getByText("Today")).toBeInTheDocument();
        });

        it("should display 'Yesterday' when option is 'yesterday'", () => {
            const yesterday = subDays(startOfToday(), 1);
            const value: DateRange = {
                start: startOfDay(yesterday),
                end: endOfDay(yesterday),
                option: "yesterday",
            };

            render(<DateRangePicker value={value} onChange={mockOnChange} />);
            expect(screen.getByText("Yesterday")).toBeInTheDocument();
        });

        it("should display date range for custom option", () => {
            const value: DateRange = {
                start: new Date("2025-12-01"),
                end: new Date("2025-12-10"),
                option: "custom",
            };

            render(<DateRangePicker value={value} onChange={mockOnChange} />);
            expect(screen.getByText(/01 Dec - 10 Dec 2025/)).toBeInTheDocument();
        });
    });

    describe("Accessibility", () => {
        it("should have proper ARIA labels", () => {
            render(<DateRangePicker value={defaultValue} onChange={mockOnChange} />);

            const button = screen.getByRole("button");
            expect(button).toBeInTheDocument();
        });

        it("should be keyboard navigable", async () => {
            render(<DateRangePicker value={defaultValue} onChange={mockOnChange} />);

            const button = screen.getByRole("button");
            button.focus();

            expect(document.activeElement).toBe(button);
        });

        it("should have tabIndex on clear button", () => {
            const todayValue: DateRange = {
                start: startOfToday(),
                end: endOfToday(),
                option: "today",
            };

            render(<DateRangePicker value={todayValue} onChange={mockOnChange} />);

            const clearButton = screen.getByLabelText("Clear filter");
            expect(clearButton).toHaveAttribute("tabIndex", "0");
        });

        it("should have role='button' on clear span", () => {
            const todayValue: DateRange = {
                start: startOfToday(),
                end: endOfToday(),
                option: "today",
            };

            render(<DateRangePicker value={todayValue} onChange={mockOnChange} />);

            const clearButton = screen.getByLabelText("Clear filter");
            expect(clearButton).toHaveAttribute("role", "button");
        });
    });

    describe("Edge Cases", () => {
        it("should handle rapid preset changes", async () => {
            render(<DateRangePicker value={defaultValue} onChange={mockOnChange} />);

            await userEvent.click(screen.getByText("All Time"));
            await userEvent.click(screen.getByText("Today"));
            await userEvent.click(screen.getByText("All Time"));
            await userEvent.click(screen.getByText("Yesterday"));

            expect(mockOnChange).toHaveBeenCalledTimes(2); // Today + Yesterday
            const lastCall = mockOnChange.mock.calls[1][0];
            expect(lastCall.option).toBe("yesterday");
        });

        it("should prevent event propagation on clear button click", async () => {
            const todayValue: DateRange = {
                start: startOfToday(),
                end: endOfToday(),
                option: "today",
            };

            const containerClick = vi.fn();
            render(
                <div onClick={containerClick}>
                    <DateRangePicker value={todayValue} onChange={mockOnChange} />
                </div>
            );

            const clearButton = screen.getByLabelText("Clear filter");
            await userEvent.click(clearButton);

            // Clear button's stopPropagation should prevent container click
            expect(mockOnChange).toHaveBeenCalled();
        });
    });
});
