"use client";

import { useState } from "react";
import { api } from "../lib/api";

type Props = {
  onClose: () => void;
  onConversationCreated: (id: string) => void;
};

export default function NewChatModal({ onClose, onConversationCreated }: Props) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSearch = async (value: string) => {
    setQuery(value);
    setError("");
    if (!value.trim()) {
      setResults([]);
      return;
    }
    setLoading(true);
    try {
      const data = await api.searchUsers(value.trim());
      setResults(data);
    } catch (e) {
      setError("Search failed");
    } finally {
      setLoading(false);
    }
  };

  const handleSelect = async (userId: string) => {
    setError("");
    try {
      const convo = await api.createOrGetDirect(userId);
      onConversationCreated(convo.id);
      onClose();
    } catch (e) {
      setError("Could not start conversation");
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-lg w-full max-w-md p-6">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-lg font-semibold text-gray-800">New Chat</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-xl leading-none"
          >
            &times;
          </button>
        </div>

        <input
          type="text"
          placeholder="Search by phone number or username"
          value={query}
          onChange={(e) => handleSearch(e.target.value)}
          autoFocus
          className="w-full border border-gray-300 rounded-lg px-4 py-2.5 outline-none focus:border-[#2C6BED] text-gray-800 mb-3"
        />

        {loading && <p className="text-sm text-gray-400">Searching...</p>}
        {error && <p className="text-sm text-red-500">{error}</p>}

        <div className="max-h-64 overflow-y-auto">
          {results.map((u) => (
            <div
              key={u.id}
              onClick={() => handleSelect(u.id)}
              className="flex items-center gap-3 px-2 py-2 rounded-lg cursor-pointer hover:bg-gray-50"
            >
              <div
                className="w-10 h-10 rounded-full flex items-center justify-center text-white font-semibold flex-shrink-0"
                style={{ backgroundColor: u.avatar_color }}
              >
                {u.display_name?.[0]?.toUpperCase()}
              </div>
              <div>
                <p className="font-medium text-gray-800">{u.display_name}</p>
                <p className="text-sm text-gray-500">{u.phone_number || u.username}</p>
              </div>
            </div>
          ))}
          {!loading && query.trim() && results.length === 0 && (
            <p className="text-sm text-gray-400 text-center mt-4">No users found</p>
          )}
        </div>
      </div>
    </div>
  );
}