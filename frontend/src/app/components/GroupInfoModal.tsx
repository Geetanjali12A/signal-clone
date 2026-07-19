"use client";

import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";

type Props = {
  conversationId: string;
  onClose: () => void;
  onUpdated: () => void;
};

export default function GroupInfoModal({ conversationId, onClose, onUpdated }: Props) {
  const { user } = useAuth();
  const [conversation, setConversation] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<any[]>([]);

  useEffect(() => {
    loadConversation();
  }, [conversationId]);

  const loadConversation = async () => {
    setLoading(true);
    try {
      const data = await api.getConversation(conversationId);
      setConversation(data);
    } catch (e) {
      setError("Could not load group info");
    } finally {
      setLoading(false);
    }
  };

  const myMembership = conversation?.participants.find(
    (p: any) => p.user.id === user?.id
  );
  const isAdmin = myMembership?.is_admin;

  const handleSearch = async (value: string) => {
    setQuery(value);
    if (!value.trim()) {
      setResults([]);
      return;
    }
    try {
      const data = await api.searchUsers(value.trim());
      const memberIds = conversation.participants.map((p: any) => p.user.id);
      setResults(data.filter((u: any) => !memberIds.includes(u.id)));
    } catch (e) {
      // ignore
    }
  };

  const handleAddMember = async (userId: string) => {
    setError("");
    try {
      await api.addMember(conversationId, userId);
      setQuery("");
      setResults([]);
      setShowAdd(false);
      await loadConversation();
      onUpdated();
    } catch (e) {
      setError("Could not add member");
    }
  };

  const handleRemoveMember = async (userId: string) => {
    setError("");
    try {
      await api.removeMember(conversationId, userId);
      await loadConversation();
      onUpdated();
    } catch (e) {
      setError("Could not remove member");
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-lg w-full max-w-md p-6 max-h-[80vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-lg font-semibold text-gray-800">Group Info</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-xl leading-none"
          >
            &times;
          </button>
        </div>

        {loading && <p className="text-gray-400 text-sm">Loading...</p>}
        {error && <p className="text-red-500 text-sm mb-2">{error}</p>}

        {conversation && (
          <>
            <div className="flex flex-col items-center mb-6">
              <div
                className="w-16 h-16 rounded-full flex items-center justify-center text-white text-2xl font-bold mb-2"
                style={{ backgroundColor: conversation.avatar_color }}
              >
                {conversation.name?.[0]?.toUpperCase()}
              </div>
              <p className="font-semibold text-gray-800">{conversation.name}</p>
              <p className="text-sm text-gray-500">
                {conversation.participants.length} members
              </p>
            </div>

            <div className="flex justify-between items-center mb-2">
              <p className="text-sm font-medium text-gray-500">Members</p>
              {isAdmin && (
                <button
                  onClick={() => setShowAdd(!showAdd)}
                  className="text-sm text-[#2C6BED] font-medium hover:underline"
                >
                  {showAdd ? "Cancel" : "+ Add member"}
                </button>
              )}
            </div>

            {showAdd && (
              <div className="mb-4">
                <input
                  type="text"
                  placeholder="Search by phone number or username"
                  value={query}
                  onChange={(e) => handleSearch(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-4 py-2 outline-none focus:border-[#2C6BED] text-gray-800 mb-2"
                />
                {results.map((u) => (
                  <div
                    key={u.id}
                    onClick={() => handleAddMember(u.id)}
                    className="flex items-center gap-3 px-2 py-2 rounded-lg cursor-pointer hover:bg-gray-50"
                  >
                    <div
                      className="w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-semibold flex-shrink-0"
                      style={{ backgroundColor: u.avatar_color }}
                    >
                      {u.display_name?.[0]?.toUpperCase()}
                    </div>
                    <p className="text-sm text-gray-800">{u.display_name}</p>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-1">
              {conversation.participants.map((p: any) => (
                <div
                  key={p.user.id}
                  className="flex items-center justify-between px-2 py-2 rounded-lg hover:bg-gray-50"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="w-9 h-9 rounded-full flex items-center justify-center text-white text-sm font-semibold flex-shrink-0"
                      style={{ backgroundColor: p.user.avatar_color }}
                    >
                      {p.user.display_name?.[0]?.toUpperCase()}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-800">
                        {p.user.display_name}
                        {p.user.id === user?.id && " (You)"}
                      </p>
                      {p.is_admin && (
                        <p className="text-xs text-[#2C6BED]">Admin</p>
                      )}
                    </div>
                  </div>
                  {isAdmin && p.user.id !== user?.id && (
                    <button
                      onClick={() => handleRemoveMember(p.user.id)}
                      className="text-xs text-red-500 hover:underline"
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}