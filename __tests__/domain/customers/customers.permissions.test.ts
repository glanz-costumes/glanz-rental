/**
 * Tests for domain/customers/customers.permissions.ts
 * @vitest-environment node
 */

import { describe, it, expect } from "vitest";
import {
  canViewCustomer,
  canEditCustomer,
  canDeleteCustomerPermission,
  canToggleCustomerActive,
} from "@/domain/customers/customers.permissions";
import type { User, Customer } from "@/lib/types";

describe("canViewCustomer", () => {
  it("should return true for authenticated user", () => {
    const user: User = {
      id: "user-1",
      role: "staff",
    } as User;
    expect(canViewCustomer(user)).toBe(true);
  });

  it("should return false for null user", () => {
    expect(canViewCustomer(null)).toBe(false);
  });

  it("should return false for undefined user", () => {
    expect(canViewCustomer(undefined)).toBe(false);
  });
});

describe("canEditCustomer", () => {
  it("should return true for authenticated user", () => {
    const user: User = {
      id: "user-1",
      role: "staff",
    } as User;
    const customer: Customer = {
      id: "customer-1",
      name: "John Doe",
      phone: "1234567890",
    } as Customer;
    expect(canEditCustomer(user, customer)).toBe(true);
  });

  it("should return false for null user", () => {
    const customer: Customer = {
      id: "customer-1",
      name: "John Doe",
      phone: "1234567890",
    } as Customer;
    expect(canEditCustomer(null, customer)).toBe(false);
  });

  it("should return false for undefined user", () => {
    const customer: Customer = {
      id: "customer-1",
      name: "John Doe",
      phone: "1234567890",
    } as Customer;
    expect(canEditCustomer(undefined, customer)).toBe(false);
  });
});

describe("canDeleteCustomerPermission", () => {
  it("should return true for authenticated user", () => {
    const user: User = {
      id: "user-1",
      role: "staff",
    } as User;
    const customer: Customer = {
      id: "customer-1",
      name: "John Doe",
      phone: "1234567890",
    } as Customer;
    expect(canDeleteCustomerPermission(user, customer)).toBe(true);
  });

  it("should return false for null user", () => {
    const customer: Customer = {
      id: "customer-1",
      name: "John Doe",
      phone: "1234567890",
    } as Customer;
    expect(canDeleteCustomerPermission(null, customer)).toBe(false);
  });

  it("should return false for undefined user", () => {
    const customer: Customer = {
      id: "customer-1",
      name: "John Doe",
      phone: "1234567890",
    } as Customer;
    expect(canDeleteCustomerPermission(undefined, customer)).toBe(false);
  });
});

describe("canToggleCustomerActive", () => {
  it("should return true for authenticated user", () => {
    const user: User = {
      id: "user-1",
      role: "staff",
    } as User;
    const customer: Customer = {
      id: "customer-1",
      name: "John Doe",
      phone: "1234567890",
    } as Customer;
    expect(canToggleCustomerActive(user, customer)).toBe(true);
  });

  it("should return false for null user", () => {
    const customer: Customer = {
      id: "customer-1",
      name: "John Doe",
      phone: "1234567890",
    } as Customer;
    expect(canToggleCustomerActive(null, customer)).toBe(false);
  });

  it("should return false for undefined user", () => {
    const customer: Customer = {
      id: "customer-1",
      name: "John Doe",
      phone: "1234567890",
    } as Customer;
    expect(canToggleCustomerActive(undefined, customer)).toBe(false);
  });
});

