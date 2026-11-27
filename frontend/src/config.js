export const API_URL = process.env.REACT_APP_API_URL ||
  process.env.REACT_APP_API ||
  process.env.REACT_APP_API_BASE ||
  (process.env.NODE_ENV === "development" ? "http://localhost:5000" : "https://studyspace-q5gn.onrender.com");
