// Date, time, duration, and label formatters (Asia/Jakarta calendar dates & timestamps).
import type { Role } from '#lib/types/index.js';

const TIME_ZONE = 'Asia/Jakarta';

const clockFormatter = new Intl.DateTimeFormat('id-ID', {
	timeZone: TIME_ZONE,
	hour: '2-digit',
	minute: '2-digit',
	hourCycle: 'h23'
});

const isoDayFormatter = new Intl.DateTimeFormat('en-CA', {
	timeZone: TIME_ZONE,
	year: 'numeric',
	month: '2-digit',
	day: '2-digit'
});

export function time(ts: string | null | undefined): string {
	return ts ? clockFormatter.format(new Date(ts)).replace('.', ':') : '--:--';
}

export function todayISO(): string {
	return isoDayFormatter.format(new Date());
}

export function thisMonth(): string {
	return todayISO().slice(0, 7);
}

function calendar(day: string): Date {
	const [y, m, d] = day.split('-').map(Number);
	return new Date(y, m - 1, d);
}

export function dateShort(day: string): string {
	return calendar(day).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
}

export function dateLong(day: string): string {
	return calendar(day).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

export function dateWeekday(day: string): string {
	return calendar(day).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short' });
}

export function dateTime(ts: string | null): string {
	if (!ts) return '';
	const d = new Date(ts);
	return `${d.toLocaleDateString('id-ID', { timeZone: TIME_ZONE, day: 'numeric', month: 'short' })}, ${time(ts)}`;
}

// Same rule as Hadirku API: a month's recap ends the day before the cut-off
// day of that month and starts on the cut-off day of the previous month.
export function cutoffPeriod(month: string, cutoffDay: number): { start: string; end: string } {
	const [y, m] = month.split('-').map(Number);
	const at = (year: number, mon: number) => {
		const last = new Date(year, mon, 0).getDate();
		return new Date(year, mon - 1, Math.min(last, cutoffDay));
	};
	const end = at(y, m);
	end.setDate(end.getDate() - 1);
	const iso = (d: Date) =>
		`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
	return { start: iso(at(m === 1 ? y - 1 : y, m === 1 ? 12 : m - 1)), end: iso(end) };
}

export function monthLabel(month: string): string {
	return calendar(month + '-01').toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
}

export function monthShortLabel(month: string): string {
	return new Intl.DateTimeFormat('id-ID', { month: 'short', year: 'numeric' }).format(new Date(`${month}-01T00:00:00`));
}

export function duration(minutes: number): string {
	const h = Math.floor(minutes / 60);
	const m = minutes % 60;
	if (!h) return `${m} mnt`;
	return m ? `${h} jam ${m} mnt` : `${h} jam`;
}

export function minutesBetween(from: string | null, to: string | null): number {
	if (!from || !to) return 0;
	return Math.max(0, Math.round((new Date(to).getTime() - new Date(from).getTime()) / 60000));
}

// Two-digit tag used as avatar: "Pengguna Demo 04" -> "04", "Siti Aminah" -> "SA".
export function initials(name: string): string {
	const digits = /(\d+)\s*$/.exec(name)?.[1];
	if (digits) return digits.slice(-2).padStart(2, '0');
	const parts = name.trim().split(/\s+/);
	return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase();
}

export const roleLabel: Record<Role | string, string> = {
	admin: 'Admin',
	hrd: 'HRD',
	karyawan: 'Karyawan'
};
