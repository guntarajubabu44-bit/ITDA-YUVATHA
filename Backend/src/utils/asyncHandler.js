/**
 * Wraps async Express route handlers and forwards any rejected promise to next().
 */
export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
