/**
 * Domain Layer
 * 
 * Centralized exports for all domain logic
 * 
 * This module provides pure business logic functions that are:
 * - Framework-agnostic (no React, Next.js dependencies)
 * - Database-agnostic (accept clients as parameters)
 * - UI-agnostic (no UI components or hooks)
 * - Testable (pure functions, easy to unit test)
 * 
 * @module domain
 */

export * from "./staff";
export * from "./branches";
export * from "./customers";
export * from "./orders";

