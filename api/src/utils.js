class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const entierPositif = (valeur, nom) => {
  const n = Number(valeur);
  if (!Number.isInteger(n) || n <= 0) throw new HttpError(400, `${nom} doit être un entier positif`);
  return n;
};

module.exports = { HttpError, asyncHandler, entierPositif };
