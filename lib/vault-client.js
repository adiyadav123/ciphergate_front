import { API_BASE_URL } from "./env.js";

export function fetchVaultData(userId) {
  return fetch(`${API_BASE_URL}/vault/all?user_id=${userId}`);
}

export function createBookmark(payload) {
  return fetch(`${API_BASE_URL}/vault/bookmarks`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function deleteBookmark(id) {
  return fetch(`${API_BASE_URL}/vault/bookmarks/${id}`, {
    method: "DELETE",
  });
}

export function createNote(payload) {
  return fetch(`${API_BASE_URL}/vault/notes`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function updateNote(id, payload) {
  return fetch(`${API_BASE_URL}/vault/notes/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function deleteNote(id) {
  return fetch(`${API_BASE_URL}/vault/notes/${id}`, {
    method: "DELETE",
  });
}
