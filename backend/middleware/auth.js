const { verifyToken } = require("../tokens");

module.exports = function (req, res, next) {
  const token = req.headers.authorization?.match(/^Bearer ([^\s]+)$/i)?.[1];
  if (!token) return res.status(401).json({ message: "Unauthorized" });

  try {
    req.user = verifyToken(token);
  } catch {
    return res.status(401).json({ message: "Invalid token" });
  }
  next();
};
