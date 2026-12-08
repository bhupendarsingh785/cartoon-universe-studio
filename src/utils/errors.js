// Ek jagah se saare error types — module kabhi plain throw nahi karega
export class AppError extends Error {
  constructor(code, message, detail = null) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.detail = detail;
  }
  toJSON() {
    return { code: this.code, message: this.message, detail: this.detail };
  }
}

export const E = {
  NOT_FOUND: "NOT_FOUND",
  INVALID: "INVALID",
  CONFLICT: "CONFLICT",
  QUOTA: "QUOTA",
  LOCKED: "LOCKED",
  INTERNAL: "INTERNAL",
};

export function invalid(msg, detail) { return new AppError(E.INVALID, msg, detail); }
export function notFound(msg, detail) { return new AppError(E.NOT_FOUND, msg, detail); }
