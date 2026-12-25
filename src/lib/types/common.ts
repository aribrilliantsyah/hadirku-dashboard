// Shared domain primitives & pagination contracts.

export type Role = 'admin' | 'hrd' | 'karyawan';
export type Status = 'pending' | 'approved' | 'rejected' | 'cancelled';
export type Kind = 'absence' | 'overtime';
export type WorkMode = 'wfo' | 'wfh';
export type DayState = 'missing' | 'late' | 'present' | 'leave';

export interface Page<T> {
	items: T[];
	total: number;
}

/** Counts per attendance state under the active search query (for filter chips). */
export interface StateCounts {
	everyone: number;
	missing: number;
	late: number;
	present: number;
	leave: number;
}
