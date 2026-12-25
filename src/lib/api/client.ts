// Core HTTP client for Hadirku API v2.
//
// Environment variables:
// - VITE_API_URL: Base URL of the backend API (empty = same origin / Vite proxy).
// - VITE_ENABLE_DEMO_MOCK: Set to "false" to completely disable demo mock accounts
//   when integrating against a live backend.

import { hasDummyUser, isDummyToken, mockDownload, MockApiError, mockRequest } from '#lib/dummy/mockApi.js';
import { ENDPOINTS } from './endpoints.js';
import { ApiError } from './errors.js';

export const API_BASE_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '') + '/api/v2';
export const IS_DEMO_MOCK_ENABLED = import.meta.env.VITE_ENABLE_DEMO_MOCK !== 'false';

const TOKEN_STORAGE_KEY = 'hadirku.token';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export function getToken(): string | null {
	return typeof localStorage === 'undefined' ? null : localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setToken(token: string | null): void {
	if (typeof localStorage === 'undefined') return;
	if (token) localStorage.setItem(TOKEN_STORAGE_KEY, token);
	else localStorage.removeItem(TOKEN_STORAGE_KEY);
}

let onUnauthorized: () => void = () => {};
export function handleUnauthorized(fn: () => void): void {
	onUnauthorized = fn;
}

function shouldUseMock(method: HttpMethod, path: string, body?: unknown): boolean {
	if (!IS_DEMO_MOCK_ENABLED) return false;
	if (isDummyToken(getToken())) return true;
	if (method === 'POST' && path === ENDPOINTS.auth.login && body && typeof body === 'object' && 'username' in body) {
		return hasDummyUser(String((body as { username?: string }).username ?? ''));
	}
	return false;
}

async function rawFetch(method: HttpMethod, path: string, body?: unknown): Promise<Response> {
	const headers: Record<string, string> = {};
	const token = getToken();
	if (token) headers.Authorization = `Bearer ${token}`;

	let payload: BodyInit | undefined;
	if (body instanceof FormData) {
		payload = body;
	} else if (body !== undefined) {
		headers['Content-Type'] = 'application/json';
		payload = JSON.stringify(body);
	}

	let res: Response;
	try {
		res = await fetch(API_BASE_URL + path, { method, headers, body: payload });
	} catch {
		throw new ApiError(0, 'network');
	}

	if (!res.ok) {
		let code = '';
		try {
			code = (await res.json()).message ?? '';
		} catch {
			// Non-JSON error bodies keep status only.
		}
		if (res.status === 401 && path !== ENDPOINTS.auth.login) onUnauthorized();
		throw new ApiError(res.status, code);
	}

	return res;
}

export async function request<T>(method: HttpMethod, path: string, body?: unknown): Promise<T> {
	if (shouldUseMock(method, path, body)) {
		try {
			return (await mockRequest(method, path, body, getToken())) as T;
		} catch (e) {
			if (e instanceof MockApiError) {
				if (e.status === 401 && path !== ENDPOINTS.auth.login) onUnauthorized();
				throw new ApiError(e.status, e.code);
			}
			throw e;
		}
	}

	const res = await rawFetch(method, path, body);
	if (res.status === 204) return undefined as T;
	return res.json() as Promise<T>;
}

export const http = {
	get: <T>(path: string) => request<T>('GET', path),
	post: <T = void>(path: string, body?: unknown) => request<T>('POST', path, body),
	put: <T = void>(path: string, body?: unknown) => request<T>('PUT', path, body),
	patch: <T = void>(path: string, body?: unknown) => request<T>('PATCH', path, body),
	delete: <T = void>(path: string) => request<T>('DELETE', path)
};

function triggerBrowserDownload(blob: Blob, filename: string): void {
	const url = URL.createObjectURL(blob);
	const a = document.createElement('a');
	a.href = url;
	a.download = filename;
	a.click();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Downloads a private attachment or Excel export using the Bearer token. */
export async function downloadFile(path: string, fallbackFilename: string): Promise<void> {
	if (IS_DEMO_MOCK_ENABLED && isDummyToken(getToken())) {
		const blob = mockDownload(path, fallbackFilename, getToken());
		triggerBrowserDownload(blob, fallbackFilename);
		return;
	}

	const res = await rawFetch('GET', path);
	const disposition = res.headers.get('Content-Disposition') ?? '';
	const resolvedName = /filename=([^;]+)/.exec(disposition)?.[1]?.replace(/^"|"$/g, '') ?? fallbackFilename;
	triggerBrowserDownload(await res.blob(), resolvedName);
}

export function buildQuery(path: string, params: Record<string, string | number | boolean | null | undefined>): string {
	const qs = new URLSearchParams();
	for (const [key, value] of Object.entries(params)) {
		if (value !== undefined && value !== null && value !== '') {
			qs.set(key, String(value));
		}
	}
	const str = qs.toString();
	if (!str) return path;
	return path + (path.includes('?') ? '&' : '?') + str;
}
