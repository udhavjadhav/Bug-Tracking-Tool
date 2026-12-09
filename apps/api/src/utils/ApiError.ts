export class ApiError extends Error {
  public readonly isOperational = true;

  constructor(
    public statusCode: number,
    message: string,
    public errors?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
    Object.setPrototypeOf(this, ApiError.prototype);
  }

  static badRequest(message = "Bad request"): ApiError { return new ApiError(400, message); }
  static unauthorized(message = "Unauthorized"): ApiError { return new ApiError(401, message); }
  static forbidden(message = "Forbidden"): ApiError { return new ApiError(403, message); }
  static notFound(message = "Resource not found"): ApiError { return new ApiError(404, message); }
  static conflict(message = "Conflict"): ApiError { return new ApiError(409, message); }
}
