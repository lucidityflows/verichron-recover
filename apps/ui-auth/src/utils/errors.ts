/**
 * Type-safe error handling utilities
 */

/**
 * Standard API error response structure
 */
export interface ApiErrorResponse {
  message: string | string[];
  statusCode?: number;
  error?: string;
  details?: Record<string, unknown>;
  [key: string]: unknown;
}

/**
 * Custom API Error class with type safety
 */
export class ApiError extends Error {
  constructor(
    message: string,
    public status?: number,
    public data?: ApiErrorResponse,
    public originalError?: Error
  ) {
    super(message);
    this.name = 'ApiError';
    Object.setPrototypeOf(this, ApiError.prototype);
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/**
 * Extract a user-friendly error message from any error type
 */
export function getErrorMessage(error: unknown, fallback = 'An unexpected error occurred'): string {
  // Handle null/undefined
  if (!error) return fallback;

  // Handle Axios-style errors: { response: { data: { message | error } } }
  if (isRecord(error) && isRecord(error.response) && isRecord(error.response.data)) {
    const { message: responseMessage, error: responseError } = error.response.data;

    if (Array.isArray(responseMessage) && responseMessage.length > 0) {
      return responseMessage.map(String).join(', ');
    }
    if (typeof responseMessage === 'string' && responseMessage) {
      return responseMessage;
    }
    if (typeof responseError === 'string' && responseError) {
      return responseError;
    }
  }

  // Handle standard Error
  if (error instanceof Error) {
    return error.message;
  }

  // Handle string errors
  if (typeof error === 'string') {
    return error;
  }

  // Handle object with message property
  if (isRecord(error) && typeof error.message === 'string') {
    return error.message;
  }

  return fallback;
}
