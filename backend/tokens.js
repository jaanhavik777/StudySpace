const jwt = require("jsonwebtoken");

const secret = process.env.JWT_SECRET;
if (!secret || Buffer.byteLength(secret.trim(), "utf8") < 32 ||
    secret === "replace-with-a-long-random-secret") {
  throw new Error("Set JWT_SECRET to a randomly generated secret of at least 32 bytes");
}

function signToken(user) {
  return jwt.sign({ id: user._id, email: user.email, name: user.name }, secret, {
    algorithm: "HS256",
    expiresIn: "7d",
  });
}

function verifyToken(token) {
  const payload = jwt.verify(token, secret, { algorithms: ["HS256"], maxAge: "7d" });
  if (!payload || typeof payload.id !== "string" || !payload.id ||
      typeof payload.email !== "string" || !Number.isFinite(payload.exp)) {
    throw new Error("Invalid token claims");
  }
  return payload;
}

module.exports = { signToken, verifyToken };
