const API_URL = process.env.NEXT_PUBLIC_API_URL;

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("token");
}

export function setToken(token: string) {
  localStorage.setItem("token", token);
}

export function clearToken() {
  localStorage.removeItem("token");
}

async function request(path: string, options: RequestInit = {}) {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(errText || `Request failed: ${res.status}`);
  }

  if (res.status === 204) return null;
  return res.json();
}

export const api = {
  requestOtp: (phone_number: string) =>
    request("/auth/request-otp", {
      method: "POST",
      body: JSON.stringify({ phone_number }),
    }),

  verifyOtp: (phone_number: string, otp: string) =>
    request("/auth/verify-otp", {
      method: "POST",
      body: JSON.stringify({ phone_number, otp }),
    }),

  onboard: (display_name: string, avatar_color: string) =>
    request("/auth/onboard", {
      method: "POST",
      body: JSON.stringify({ display_name, avatar_color }),
    }),

  me: () => request("/auth/me"),

  listContacts: () => request("/contacts"),

  addContact: (contact_user_id: string, nickname?: string) =>
    request("/contacts", {
      method: "POST",
      body: JSON.stringify({ contact_user_id, nickname }),
    }),

  searchUsers: (query: string) =>
    request(`/contacts/search?q=${encodeURIComponent(query)}`),

  listConversations: () => request("/conversations"),

  createOrGetDirect: (user_id: string) =>
    request("/conversations/direct", {
      method: "POST",
      body: JSON.stringify({ user_id }),
    }),

  createGroup: (name: string, member_ids: string[]) =>
    request("/conversations/group", {
      method: "POST",
      body: JSON.stringify({ name, member_ids }),
    }),

  getConversation: (id: string) => request(`/conversations/${id}`),

  addMember: (conversationId: string, user_id: string) =>
    request(`/conversations/${conversationId}/members`, {
      method: "POST",
      body: JSON.stringify({ user_id }),
    }),

  removeMember: (conversationId: string, userId: string) =>
    request(`/conversations/${conversationId}/members/${userId}`, {
      method: "DELETE",
    }),

  getMessages: (conversationId: string) =>
    request(`/conversations/${conversationId}/messages`),

  markRead: (conversationId: string) =>
    request(`/conversations/${conversationId}/read`, { method: "POST" }),
};