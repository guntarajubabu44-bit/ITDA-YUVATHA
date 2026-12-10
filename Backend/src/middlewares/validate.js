/**
 * Validates req.body, req.query, and req.params against provided Zod schemas.
 * Parsed results are stored on req.validated while req.body is replaced with parsed data.
 */
export function validate({ body, query, params } = {}) {
  return (req, _res, next) => {
    try {
      req.validated = req.validated || {};

      if (params) {
        req.validated.params = params.parse(req.params);
      }
      if (query) {
        req.validated.query = query.parse(req.query);
      }
      if (body) {
        const parsedBody = body.parse(req.body);
        req.validated.body = parsedBody;
        req.body = parsedBody;
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}
