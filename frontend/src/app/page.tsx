"use client";

import { useEffect, useState } from "react";
import ProtectedRoute from "./context/ProtectedRoute";
import { useAuth } from "./context/AuthContext";
import { api } from "./lib/api";
import NewChatModal from "./components/NewChatModal";
import ChatWindow from "./components/ChatWindow";
import NewGroupModal from "./components/NewGroupModal";

type Conversation = {
  id: string;
  type: "direct" | "group";
  name: string | null;
  avatar_color: string;
  participants: { user: any; is_admin: boolean }[];
  last_message: any;
  unread_count: number;
};

function HomeContent() {
  const { user, logout } = useAuth();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [showNewChat, setShowNewChat] = useState(false);
  const [showNewGroup, setShowNewGroup] = useState(false);

  useEffect(() => {
    loadConversations();
  }, []);

  const loadConversations = async () => {
    try {
      const data = await api.listConversations();
      setConversations(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const getConvoName = (c: Conversation) => {
    if (c.type === "group") return c.name || "Group";
    const other = c.participants.find((p) => p.user.id !== user?.id);
    return other?.user.display_name || "Unknown";
  };

  const getConvoColor = (c: Conversation) => {
    if (c.type === "group") return c.avatar_color;
    const other = c.participants.find((p) => p.user.id !== user?.id);
    return other?.user.avatar_color || "#2C6BED";
  };

  return (
    <div className="h-screen flex bg-white">
      {/* Sidebar */}
      <div className="w-[380px] border-r border-gray-200 flex flex-col">
        {/* Header */}
        <div className="h-16 flex items-center justify-between px-4 border-b border-gray-200">
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-full flex items-center justify-center text-white font-semibold"
              style={{ backgroundColor: user?.avatar_color }}
            >
              {user?.display_name?.[0]?.toUpperCase()}
            </div>
            <span className="font-semibold text-gray-800">{user?.display_name}</span>
          </div>
          <button
            onClick={() => setShowNewChat(true)}
            className="text-sm text-[#2C6BED] font-medium hover:underline mr-3"
          >
            + New Chat
          </button>
          <button
            onClick={() => setShowNewGroup(true)}
            className="text-sm text-[#2C6BED] font-medium hover:underline mr-3"
          >
            + New Group
          </button>
          <button
            onClick={logout}
            className="text-sm text-gray-500 hover:text-red-500"
          >
            Logout
          </button>
        </div>

        {/* Conversation list */}
        <div className="flex-1 overflow-y-auto">
          {loading && (
            <p className="text-center text-gray-400 mt-8">Loading chats...</p>
          )}
          {!loading && conversations.length === 0 && (
            <p className="text-center text-gray-400 mt-8 px-6">
              No conversations yet. Start one from your contacts.
            </p>
          )}
          {conversations.map((c) => (
            <div
              key={c.id}
              onClick={() => setSelectedId(c.id)}
              className={`flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-gray-50 border-b border-gray-100 ${
                selectedId === c.id ? "bg-blue-50" : ""
              }`}
            >
              <div
                className="w-12 h-12 rounded-full flex items-center justify-center text-white font-semibold flex-shrink-0"
                style={{ backgroundColor: getConvoColor(c) }}
              >
                {getConvoName(c)[0]?.toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex justify-between items-center">
                  <span className="font-medium text-gray-800 truncate">
                    {getConvoName(c)}
                  </span>
                </div>
                <p className="text-sm text-gray-500 truncate">
                  {c.last_message?.content || "No messages yet"}
                </p>
              </div>
              {c.unread_count > 0 && (
                <span className="bg-[#2C6BED] text-white text-xs rounded-full w-5 h-5 flex items-center justify-center flex-shrink-0">
                  {c.unread_count}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Chat area */}
      <div className="flex-1 flex flex-col bg-[#f7f8fa]">
        {selectedId ? (
          (() => {
            const selectedConvo = conversations.find((c) => c.id === selectedId);
            if (!selectedConvo) return null;
            return (
              <ChatWindow
                conversationId={selectedId}
                conversationName={getConvoName(selectedConvo)}
                conversationColor={getConvoColor(selectedConvo)}
                isGroup={selectedConvo.type === "group"}
                onGroupUpdated={loadConversations}
              />
            );
          })()
        ) : (
          <div className="flex-1 flex items-center justify-center text-center text-gray-400">
            <p className="text-lg">Select a conversation to start chatting</p>
          </div>
        )}
      </div>

      {showNewChat && (
        <NewChatModal
          onClose={() => setShowNewChat(false)}
          onConversationCreated={(id) => {
            loadConversations();
            setSelectedId(id);
          }}
        />
      )}

      {showNewGroup && (
        <NewGroupModal
          onClose={() => setShowNewGroup(false)}
          onGroupCreated={(id) => {
            loadConversations();
            setSelectedId(id);
          }}
        />
      )}
    </div>
  );
}

export default function Home() {
  return (
    <ProtectedRoute>
      <HomeContent />
    </ProtectedRoute>
  );
}