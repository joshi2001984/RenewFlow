function validate(schemas = {}) {
  return async (req, res, next) => {
    try {
      req.validated = req.validated || {};
      if (schemas.body) {
        req.body = await schemas.body.parseAsync(req.body);
        req.validated.body = req.body;
      }
      if (schemas.query) {
        req.validated.query = await schemas.query.parseAsync(req.query);
      }
      if (schemas.params) {
        req.validated.params = await schemas.params.parseAsync(req.params);
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}

module.exports = validate;
