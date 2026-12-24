// Thin client for Hadirku API. In development Vite proxies /api to the API
// (see vite.config.ts); a production build points VITE_API_URL at it, or serves
// both from one origin.

import { hasDummyUser, isDummyToken, mockDownload, MockApiError, mockRequest } from './dummy/mockApi';

const base = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '') + '/api/v2';
const tokenKey = 'hadirku.token';

export class ApiError extends Error {
	constructor(
		readonly status: number,
		readonly code: string
	) {
		super(describe(status, code));
	}
}

// Server codes are stable identifiers; the dashboard shows what they mean.
const messages: Record<string, string> = {
	invalid_credentials: 'Username atau sandi salah.',
	device_mismatch: 'Akun ini hanya bisa masuk dari ponsel yang terdaftar. Minta admin mereset perangkat.',
	invalid_session: 'Sesi berakhir. Masuk lagi untuk melanjutkan.',
	login_required: 'Sesi berakhir. Masuk lagi untuk melanjutkan.',
	admin_required: 'Hanya admin yang bisa melakukan ini.',
	manager_required: 'Hanya HRD atau admin yang bisa melakukan ini.',
	'staff access required': 'Hanya HRD atau admin yang bisa melakukan ini.',
	forbidden: 'Anda tidak punya akses ke data ini.',
	invalid_fields: 'Periksa lagi isian yang ditandai.',
	invalid_body: 'Isian tidak bisa dibaca. Muat ulang halaman lalu coba lagi.',
	invalid_input: 'Periksa lagi isian yang ditandai.',
	invalid_absence_type: 'Pilih jenis izin.',
	absence_is_self_service: 'Izin diajukan oleh karyawan sendiri.',
	overtime_requested_by_supervisor: 'Lembur Anda diajukan oleh atasan langsung.',
	direct_supervisor_required: 'Lembur hanya bisa diajukan untuk anggota tim langsung.',
	awaiting_supervisor: 'Pengajuan ini sedang menunggu atasan lain.',
	awaiting_hrd: 'Pengajuan ini menunggu persetujuan HRD.',
	top_hrd_required: 'Tahap HRD diputuskan oleh HRD yang tidak punya atasan.',
	owner_required: 'Hanya karyawan atau atasan yang mengajukan yang bisa membatalkan.',
	attendance_exists: 'Karyawan sudah absen di tanggal itu, jadi izin tidak bisa disetujui.',
	leave_exhausted: 'Jatah cuti karyawan ini sudah habis.',
	duplicate_record: 'Data yang sama sudah ada. Untuk pengajuan, cek tanggal dan jenisnya.',
	record_missing_or_invalid_state: 'Data sudah berubah atau tidak ditemukan. Muat ulang halaman.',
	outside_office_radius: 'Lokasi Anda di luar radius kantor. Absen WFO harus di area kantor.',
	wfh_disabled: 'Akun Anda tidak diizinkan WFH.',
	invalid_supervisor: 'Atasan tidak valid. Seseorang tidak bisa menjadi atasan dari atasannya sendiri.',
	cannot_disable_own_admin: 'Anda tidak bisa menonaktifkan atau menurunkan peran akun sendiri.',
	already_exists: 'Username atau email sudah dipakai.',
	user_not_found: 'Pengguna tidak ditemukan.',
	password_too_long: 'Sandi maksimal 72 karakter.',
	invalid_office: 'Periksa lagi isian kantor.',
	name_required: 'Nama wajib diisi.',
	holiday_missing: 'Hari libur ini sudah dihapus.',
	invalid_date: 'Tanggal tidak valid.',
	'file too large': 'Berkas lebih dari 8 MB.',
	'invalid file': 'Berkas harus JPEG, PNG, atau PDF.',
	'office configuration required': 'Isi pengaturan kantor dulu.',
	'use a date range of 1 to 366 days': 'Pilih rentang 1 sampai 366 hari.',
	'not found': 'Data tidak ditemukan.'
};

function describe(status: number, code: string): string {
	if (messages[code]) return messages[code];
	if (status === 0) return 'Tidak bisa terhubung ke Hadirku API. Periksa koneksi lalu coba lagi.';
	if (status >= 500) return 'Server sedang bermasalah. Coba lagi beberapa saat lagi.';
	return `Permintaan ditolak (${status}${code ? `, ${code}` : ''}).`;
}

export function getToken(): string | null {
	return typeof localStorage === 'undefined' ? null : localStorage.getItem(tokenKey);
}

export function setToken(token: string | null) {
	if (token) localStorage.setItem(tokenKey, token);
	else localStorage.removeItem(tokenKey);
}

let onUnauthorized: () => void = () => {};
export function handleUnauthorized(fn: () => void) {
	onUnauthorized = fn;
}

async function send(method: string, path: string, body?: unknown): Promise<Response> {
	const headers: Record<string, string> = {};
	const token = getToken();
	if (token) headers.Authorization = `Bearer ${token}`;
	let payload: BodyInit | undefined;
	if (body instanceof FormData) payload = body;
	else if (body !== undefined) {
		headers['Content-Type'] = 'application/json';
		payload = JSON.stringify(body);
	}
	let res: Response;
	try {
		res = await fetch(base + path, { method, headers, body: payload });
	} catch {
		throw new ApiError(0, 'network');
	}
	if (!res.ok) {
		let code = '';
		try {
			code = (await res.json()).message ?? '';
		} catch {
			// Non-JSON error bodies keep the status only.
		}
		if (res.status === 401 && path !== '/auth/login') onUnauthorized();
		throw new ApiError(res.status, code);
	}
	return res;
}

function shouldUseMock(method: string, path: string, body?: unknown): boolean {
	if (isDummyToken(getToken())) return true;
	if (method === 'POST' && path === '/auth/login' && body && typeof body === 'object' && 'username' in body) {
		return hasDummyUser(String((body as { username?: string }).username ?? ''));
	}
	return false;
}

export async function api<T>(method: string, path: string, body?: unknown): Promise<T> {
	if (shouldUseMock(method, path, body)) {
		try {
			return (await mockRequest(method, path, body, getToken())) as T;
		} catch (e) {
			if (e instanceof MockApiError) {
				if (e.status === 401 && path !== '/auth/login') onUnauthorized();
				throw new ApiError(e.status, e.code);
			}
			throw e;
		}
	}
	const res = await send(method, path, body);
	if (res.status === 204) return undefined as T;
	return res.json() as Promise<T>;
}

export const get = <T>(path: string) => api<T>('GET', path);

// Private files and Excel exports need the Bearer header, so they are fetched
// and handed to the browser as a download.
export async function download(path: string, filename: string) {
	if (isDummyToken(getToken())) {
		const blob = mockDownload(path, filename, getToken());
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = filename;
		a.click();
		setTimeout(() => URL.revokeObjectURL(url), 1000);
		return;
	}
	const res = await send('GET', path);
	const url = URL.createObjectURL(await res.blob());
	const disposition = res.headers.get('Content-Disposition') ?? '';
	const a = document.createElement('a');
	a.href = url;
	a.download = /filename=([^;]+)/.exec(disposition)?.[1] ?? filename;
	a.click();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function upload(file: File): Promise<string> {
	const form = new FormData();
	form.append('file', file);
	const res = await api<{ id: string }>('POST', '/uploads', form);
	return res.id;
}
