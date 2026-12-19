export class DomainError extends Error {
  constructor(message, code = 'DOMAIN_ERROR', field = null) {
    super(message);
    this.name = this.constructor.name;
    this.code = code;
    this.field = field;
  }
}

export class ValidationError extends DomainError {
  constructor(message, field = null) {
    super(message, 'VALIDATION_ERROR', field);
  }
}

export class NotFoundError extends DomainError {
  constructor(message, field = null) {
    super(message, 'NOT_FOUND', field);
  }
}

export class ConflictError extends DomainError {
  constructor(message, field = null) {
    super(message, 'CONFLICT', field);
  }
}

export class ForbiddenError extends DomainError {
  constructor(message, field = null) {
    super(message, 'FORBIDDEN', field);
  }
}
