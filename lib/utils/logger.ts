/**
 * Structured Logging Utility
 * Provides consistent, structured logging across the application
 * Ready for integration with monitoring services (Sentry, DataDog, etc.)
 * 
 * @module lib/utils/logger
 */

type LogLevel = "debug" | "info" | "warn" | "error";

interface LogContext {
  [key: string]: unknown;
  requestId?: string;
  userId?: string;
  operation?: string;
  duration?: number;
}

class Logger {
  private isDevelopment = process.env.NODE_ENV === "development";
  private isProduction = process.env.NODE_ENV === "production";

  /**
   * Generate a unique request ID for tracking
   */
  generateRequestId(): string {
    return `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
  }

  /**
   * Format log entry with structured data
   */
  private formatLog(
    level: LogLevel,
    message: string,
    context?: LogContext
  ): void {
    const timestamp = new Date().toISOString();
    const logEntry = {
      timestamp,
      level,
      message,
      ...context,
    };

    // In production, send to monitoring service
    if (this.isProduction) {
      // TODO: Integrate with monitoring service
      // Example: Sentry.captureMessage(message, { level, extra: context });
    }

    // Console output (development or fallback)
    const consoleMethod = level === "error" ? console.error : 
                         level === "warn" ? console.warn :
                         level === "debug" ? console.debug : 
                         console.log;
    
    consoleMethod(`[${level.toUpperCase()}] ${timestamp}`, message, context || "");
  }

  /**
   * Log debug information (development only)
   */
  debug(message: string, context?: LogContext): void {
    if (this.isDevelopment) {
      this.formatLog("debug", message, context);
    }
  }

  /**
   * Log informational messages
   */
  info(message: string, context?: LogContext): void {
    this.formatLog("info", message, context);
  }

  /**
   * Log warnings
   */
  warn(message: string, context?: LogContext): void {
    this.formatLog("warn", message, context);
  }

  /**
   * Log errors
   */
  error(message: string, error?: Error | unknown, context?: LogContext): void {
    const errorContext: LogContext = {
      ...context,
      error: error instanceof Error ? {
        name: error.name,
        message: error.message,
        stack: error.stack,
      } : error,
    };

    this.formatLog("error", message, errorContext);
  }

  /**
   * Log API request
   */
  logRequest(
    method: string,
    path: string,
    requestId: string,
    context?: LogContext
  ): void {
    this.info(`${method} ${path}`, {
      ...context,
      requestId,
      type: "request",
    });
  }

  /**
   * Log API response
   */
  logResponse(
    method: string,
    path: string,
    statusCode: number,
    requestId: string,
    duration?: number,
    context?: LogContext
  ): void {
    this.info(`${method} ${path} ${statusCode}`, {
      ...context,
      requestId,
      statusCode,
      duration,
      type: "response",
    });
  }

  /**
   * Log database operation
   */
  logDatabase(
    operation: string,
    table: string,
    requestId?: string,
    context?: LogContext
  ): void {
    this.debug(`DB ${operation} ${table}`, {
      ...context,
      requestId,
      operation,
      table,
      type: "database",
    });
  }
}

// Export singleton instance
export const logger = new Logger();

// Export types
export type { LogLevel, LogContext };

