/**
 * Failures the adapters report to the application, so it can tell them apart from bugs. Their
 * messages are technical; the screens word what the person reads.
 */

/** The server could not be reached (no internet, timeout). The station keeps working offline. */
export class OfflineError extends Error {
  constructor(message = 'The server could not be reached.') {
    super(message);
    this.name = 'OfflineError';
  }
}

/** The server answered with an error; `message` is the API's, meant for the person. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** The session expired or was closed: the station must sign in again. */
export class SessionExpiredError extends Error {
  constructor() {
    super('The station session ended.');
    this.name = 'SessionExpiredError';
  }
}
