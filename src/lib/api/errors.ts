// Stable server error codes mapped to user-facing Indonesian messages.
// Backend devs: keep response `{ "message": "<code>" }` aligned with this table.

export const API_ERROR_MESSAGES: Record<string, string> = {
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

export function describeApiError(status: number, code: string): string {
	if (API_ERROR_MESSAGES[code]) return API_ERROR_MESSAGES[code];
	if (status === 0) return 'Tidak bisa terhubung ke Hadirku API. Periksa koneksi lalu coba lagi.';
	if (status >= 500) return 'Server sedang bermasalah. Coba lagi beberapa saat lagi.';
	return `Permintaan ditolak (${status}${code ? `, ${code}` : ''}).`;
}

export class ApiError extends Error {
	constructor(
		readonly status: number,
		readonly code: string
	) {
		super(describeApiError(status, code));
		this.name = 'ApiError';
	}
}
