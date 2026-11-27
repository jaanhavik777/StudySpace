import { io } from "socket.io-client";

import { API_URL } from "./config";

const SOCKET_URL = process.env.REACT_APP_SOCKET_URL || API_URL;

export function createSocket(token) {
  return io(SOCKET_URL, {
    auth: { token },
    autoConnect: false,
    transports: ["websocket"],
    reconnection: true,
    reconnectionAttempts: 5,
  });
}