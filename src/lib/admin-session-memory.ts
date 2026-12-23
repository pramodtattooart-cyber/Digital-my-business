'use client';

// In-memory only admin bearer token store (never persisted to localStorage or sessionStorage).
let activeAdminBearerToken: string | null = null;
let activeAdminEmail: string | null = null;

export function setInMemoryAdminSession(token: string | null, email?: string | null) {
  activeAdminBearerToken = token;
  activeAdminEmail = token ? (email || null) : null;
}

export function getInMemoryAdminToken(): string | null {
  return activeAdminBearerToken;
}

export function getInMemoryAdminEmail(): string | null {
  return activeAdminEmail;
}

export function clearInMemoryAdminSession() {
  activeAdminBearerToken = null;
  activeAdminEmail = null;
}
