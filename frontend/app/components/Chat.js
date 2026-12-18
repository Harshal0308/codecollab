"use client";

import { useState, useEffect, useRef } from "react";

export default function ChatRoom({ roomId, username, socket }) {
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState([]);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    if (!socket || !roomId) return;

    const joinChatRoom = () => {
      socket.emit("joinChat", { roomId, username });
    };

    const handleChatHistory = (history) => {
      if (Array.isArray(history)) {
        setMessages(history);
      }
    };

    const handleReceiveMessage = (newMessage) => {
      setMessages((prev) => [...prev, newMessage]);
    };

    socket.on("connect", joinChatRoom);
    socket.on("chatHistory", handleChatHistory);
    socket.on("receiveMessage", handleReceiveMessage);

    joinChatRoom();

    return () => {
      socket.emit("leaveChat");
      socket.off("connect", joinChatRoom);
      socket.off("chatHistory", handleChatHistory);
      socket.off("receiveMessage", handleReceiveMessage);
    };
  }, [roomId, username, socket]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendMessage = (e) => {
    e?.preventDefault();
    const trimmed = message.trim();
    if (!trimmed || !socket) return;

    socket.emit("sendMessage", { roomId, message: trimmed, username });
    setMessage("");
  };

  return (
    <div className="flex flex-col">
      <div className="h-64 overflow-y-auto bg-gray-800 border border-gray-700 p-3 rounded-lg mb-3 space-y-2">
        {messages.map((msg, index) => (
          <div
            key={index}
            className={`text-sm ${
              msg.username === "System" ? "text-gray-400 italic" : "text-gray-100"
            }`}
          >
            {msg.username !== "System" && (
              <strong className="text-blue-400">{msg.username || "Guest"}: </strong>
            )}
            <span>{msg.message}</span>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      <form onSubmit={sendMessage} className="flex items-center gap-2">
        <input
          type="text"
          className="flex-1 p-2 bg-gray-800 border border-gray-600 rounded-lg text-sm text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Type a message..."
        />
        <button
          type="submit"
          disabled={!message.trim()}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-700 disabled:cursor-not-allowed text-white text-sm rounded-lg"
        >
          Send
        </button>
      </form>
    </div>
  );
}
