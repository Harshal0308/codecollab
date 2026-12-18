"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import { v4 as uuidv4 } from "uuid";
import { createSocket } from "../../utils/socket";
import Editor from "../../components/Editor";
import VideoChat from "../../components/Video";
import ChatRoom from "../../components/Chat";

function RoomContent() {
  const { roomID } = useParams();
  const roomId = typeof roomID === "string" ? decodeURIComponent(roomID) : "";
  const searchParams = useSearchParams();

  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [syncError, setSyncError] = useState("");
  const [userId] = useState(() => uuidv4());
  const [username, setUsername] = useState("Guest");
  const [showVideo, setShowVideo] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const paramName = searchParams.get("username")?.trim();
    const storedName = localStorage.getItem("username")?.trim();
    setUsername(paramName || storedName || "Guest");
  }, [searchParams]);

  useEffect(() => {
    if (!roomId) return;

    const socketInstance = createSocket({ roomID: roomId });
    const handleConnect = () => {
      setIsConnected(true);
      setSyncError("");
    };
    const handleDisconnect = () => setIsConnected(false);
    const handleConnectError = (err) => {
      setIsConnected(false);
      setSyncError(err?.message || "Connection failed");
    };

    socketInstance.on("connect", handleConnect);
    socketInstance.on("disconnect", handleDisconnect);
    socketInstance.on("connect_error", handleConnectError);
    setIsConnected(socketInstance.connected);
    setSocket(socketInstance);

    return () => {
      socketInstance.off("connect", handleConnect);
      socketInstance.off("disconnect", handleDisconnect);
      socketInstance.off("connect_error", handleConnectError);
      socketInstance.disconnect();
      setIsConnected(false);
      setSyncError("");
      setSocket(null);
    };
  }, [roomId]);

  const handleCopyRoomId = async () => {
    try {
      await navigator.clipboard.writeText(roomId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API may be unavailable in insecure contexts
    }
  };

  if (!socket) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-900 text-white">
        Connecting to room...
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-gray-900 text-white">
      <header className="bg-gray-800 px-4 py-3 flex flex-wrap justify-between items-center gap-3 border-b border-gray-700">
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="text-lg md:text-xl font-bold">
            CodeCollab: <span className="text-blue-400 break-all">{roomId}</span>
          </h1>
          <button
            onClick={handleCopyRoomId}
            className="text-xs px-2.5 py-1 rounded bg-gray-700 hover:bg-gray-600 text-gray-200"
          >
            {copied ? "Copied!" : "Copy Room ID"}
          </button>
          <span
            className={`text-xs px-2 py-0.5 rounded-full ${
              isConnected
                ? "bg-green-900/60 text-green-300 border border-green-700"
                : "bg-red-900/60 text-red-300 border border-red-700"
            }`}
            title={syncError || undefined}
          >
            {isConnected
              ? "Sync Connected"
              : syncError
                ? `Sync Disconnected (${syncError})`
                : "Sync Disconnected"}
          </span>
        </div>
        <div className="flex items-center gap-4 text-sm">
          <span className="text-gray-300">Signed in as: {username}</span>
          <Link href="/dashboard" className="text-blue-400 hover:underline">
            Dashboard
          </Link>
        </div>
      </header>

      <div className="flex-1 flex flex-col md:flex-row min-h-0">
        <div className="md:w-2/3 bg-gray-800 p-3 flex flex-col min-h-0">
          <div className="bg-gray-700 rounded p-2 flex-1 min-h-0">
            <Editor roomId={roomId} socket={socket} />
          </div>
        </div>

        <div className="flex flex-col md:w-1/3 bg-gray-800 p-3 gap-4 border-t md:border-t-0 md:border-l border-gray-700">
          <div className="bg-gray-900 rounded-lg p-4 shadow-md border border-gray-700">
            <h3 className="text-lg font-semibold mb-3">Live Group Chat</h3>
            <ChatRoom roomId={roomId} username={username} socket={socket} />
          </div>

          {!showVideo ? (
            <div className="flex items-center justify-center">
              <button
                onClick={() => setShowVideo(true)}
                className="w-full py-3 rounded bg-green-600 hover:bg-green-700 font-semibold transition"
              >
                Join Video Call
              </button>
            </div>
          ) : (
            <div className="bg-gray-900 rounded-lg shadow-md border border-gray-700 overflow-hidden">
              <VideoChat
                roomId={roomId}
                socket={socket}
                userId={userId}
                setShowVideo={setShowVideo}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function RoomPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-screen bg-gray-900 text-white">
          Loading room...
        </div>
      }
    >
      <RoomContent />
    </Suspense>
  );
}
