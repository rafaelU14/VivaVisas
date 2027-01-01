export class HttpError extends Error {
  constructor(status, message, field = undefined) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.field = field;
  }
}