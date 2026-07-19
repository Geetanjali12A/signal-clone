"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
import { socketManager } from "../lib/socket";
import { useAuth } from "../context/AuthContext";
import GroupInfoModal from "./GroupInfoModal";

type Props = {
  conversationId: string;
  conversationName: string;
  conversationColor: string;
  isGroup?: boolean;
  onGroupUpdated?: () => void;
};

type Message = {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  status: string;
  created_at: string;
};

export default function ChatWindow({ conversationId, conversationName, conversationColor, isGroup, onGroupUpdated }: Props) {
  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [isOtherTyping, setIsOtherTyping] = useState(false);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const [loading, setLoading] = useState(true);
  const [showGroupInfo, setShowGroupInfo] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadMessages();

    const unsubscribe = socketManager.onMessage((data) => {
      if (data.type === "message:new" && data.payload.conversation_id === conversationId) {
        setMessages((prev) => [...prev, data.payload]);
        api.markRead(conversationId).catch(() => {});
      }
      if (data.type === "message:ack" && data.payload.conversation_id === conversationId) {
        setMessages((prev) => {
          const exists = prev.some((m) => m.id === data.payload.id);
          if (exists) return prev;
          return [...prev, data.payload];
        });
      }
      if (data.type === "message:read" && data.payload.conversation_id === conversationId) {
        setMessages((prev) =>
          prev.map((m) =>
            m.sender_id === user?.id ? { ...m, status: "read" } : m
          )
        );
      }
      if (data.type === "typing:start" && data.payload.conversation_id === conversationId) {
        setIsOtherTyping(true);
      }
      if (data.type === "typing:stop" && data.payload.conversation_id === conversationId) {
        setIsOtherTyping(false);
      }
    });

    return () => unsubscribe();
  }, [conversationId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isOtherTyping]);

  const loadMessages = async () => {
    setLoading(true);
    try {
      const data = await api.getMessages(conversationId);
      setMessages(data);
      await api.markRead(conversationId);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleTextChange = (value: string) => {
    setText(value);
    socketManager.send("typing:start", { conversation_id: conversationId });

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    typingTimeoutRef.current = setTimeout(() => {
      socketManager.send("typing:stop", { conversation_id: conversationId });
    }, 2000);
  };

  const handleSend = () => {
    if (!text.trim()) return;
    socketManager.send("message:send", {
      conversation_id: conversationId,
      content: text.trim(),
    });
    setText("");
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    socketManager.send("typing:stop", { conversation_id: conversationId });
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const formatTime = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  return (
    <div className="flex flex-col h-full w-full">
      {/* Header */}
      <div
        onClick={() => isGroup && setShowGroupInfo(true)}
        className={`h-16 flex items-center gap-3 px-4 border-b border-gray-200 bg-white ${
          isGroup ? "cursor-pointer hover:bg-gray-50" : ""
        }`}
      >
        <div
          className="w-9 h-9 rounded-full flex items-center justify-center text-white font-semibold"
          style={{ backgroundColor: conversationColor }}
        >
          {conversationName[0]?.toUpperCase()}
        </div>
        <div className="flex flex-col">
          <span className="font-semibold text-gray-800">{conversationName}</span>
          {isOtherTyping && (
            <span className="text-xs text-[#2C6BED]">typing...</span>
          )}
        </div>
      </div>

      {showGroupInfo && (
        <GroupInfoModal
          conversationId={conversationId}
          onClose={() => setShowGroupInfo(false)}
          onUpdated={() => onGroupUpdated?.()}
        />
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-6 py-4 bg-[#f7f8fa] flex flex-col gap-2">
        {loading && <p className="text-center text-gray-400">Loading messages...</p>}
        {!loading && messages.length === 0 && (
          <p className="text-center text-gray-400 mt-8">
            No messages yet. Say hello!
          </p>
        )}
        {messages.map((m) => {
          const isMine = m.sender_id === user?.id;
          return (
            <div
              key={m.id}
              className={`max-w-[65%] px-3 py-2 rounded-lg ${
                isMine
                  ? "self-end bg-[#2C6BED] text-white rounded-br-none"
                  : "self-start bg-white text-gray-800 rounded-bl-none shadow-sm"
              }`}
            >
              <p className="text-sm break-words">{m.content}</p>
              <div
                className={`text-[10px] mt-1 flex items-center gap-1 justify-end ${
                  isMine ? "text-blue-100" : "text-gray-400"
                }`}
              >
                <span>{formatTime(m.created_at)}</span>
                {isMine && (
                  <span>
                    {m.status === "read" ? "✓✓" : m.status === "delivered" ? "✓✓" : "✓"}
                  </span>
                )}
              </div>
            </div>
          );
        })}
        {isOtherTyping && (
          <div className="self-start bg-white text-gray-400 text-sm px-3 py-2 rounded-lg rounded-bl-none shadow-sm">
            typing...
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="border-t border-gray-200 bg-white px-4 py-3 flex items-center gap-3">
        <input
          type="text"
          placeholder="Type a message"
          value={text}
          onChange={(e) => handleTextChange(e.target.value)}
          onKeyDown={handleKeyDown}
          className="flex-1 border border-gray-300 rounded-full px-4 py-2.5 outline-none focus:border-[#2C6BED] text-gray-800"
        />
        <button
          onClick={handleSend}
          className="bg-[#2C6BED] text-white rounded-full w-10 h-10 flex items-center justify-center hover:bg-[#2258c9] transition flex-shrink-0"
        >
          ➤
        </button>
      </div>
    </div>
  );
}