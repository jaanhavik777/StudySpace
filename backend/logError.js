module.exports = function logError(message, error) {
  // PostgreSQL error details can contain query values and credentials.
  const code = error?.code;
  if (typeof code === "string" && code.length > 0 && code.length <= 32 && !/[^A-Z0-9_]/.test(code)) {
    console.error(message, code);
  } else {
    console.error(message);
  }
};
