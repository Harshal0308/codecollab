import { io } from "socket.io-client";

function resolveSocketUrl() {
  const configured =
    process.env.NEXT_PUBLIC_SOCKET_URL || process.env.NEXT_PUBLIC_API_URL;

  if (typeof window !== "undefined") {
    if (configured === "same-origin" || configured === "") {
      return window.location.origin;
    }

    const isLocalHost =
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1";
    const isStandaloneDevPort = window.location.port === "3000";
    const pointsToLocalBackend =
      !configured ||
      configured.includes("localhost") ||
      configured.includes("127.0.0.1");

    if (pointsToLocalBackend && (!isLocalHost || !isStandaloneDevPort)) {
      return window.location.origin;
    }
  }

  return (configured || "http://localhost:4000").replace(/\/+$/, "");
}

export function createSocket(query = {}) {
  return io(resolveSocketUrl(), {
    query,
    transports: ["polling", "websocket"],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
  });
}
