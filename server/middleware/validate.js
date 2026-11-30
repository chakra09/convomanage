const { validationResult } = require('express-validator');
const ApiError = require('../utils/ApiError');

// Runs express-validator chains and turns failures into one 400 error.
module.exports = (chains) => [
  ...chains,
  (req, res, next) => {
    const result = validationResult(req);
    if (result.isEmpty()) return next();
    const errors = result.array().map((e) => ({ field: e.path, message: e.msg }));
    next(new ApiError(400, errors[0].message, errors));
  },
];
