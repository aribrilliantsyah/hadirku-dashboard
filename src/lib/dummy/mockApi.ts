import raw from './data.json';
import {
	dummyAbsenceTypes,
	dummyApprovalSteps,
	dummyHolidays,
	dummyOffice,
	dummyReports,
	dummySubmissions,
	dummyUsers,
	getUserDummyData
} from './index';
import { cutoffPeriod, todayISO } from '#lib/utils/format.js';
import type {
	AbsenceType,
	ApprovalStep,
	Attendance,
	DayState,
	DecidedApproval,
	EmployeeBalance,
	Holiday,
	Kind,
	MonitorRow,
	NamedSubmission,
	Office,
	PendingApproval,
	Recap,
	Report,
	ReportSnapshot,
	Role,
	StateCounts,
	Status,
	TeamMember,
	UserListItem
} from '#lib/types/index.js';

export class MockApiError extends Error {
	constructor(
		readonly status: number,
		readonly code: string
	) {
		super(code);
	}
}

export const DUMMY_TOKEN_PREFIX = 'dummy:';

export function isDummyToken(token: string | null): boolean {
	return !!token && token.startsWith(DUMMY_TOKEN_PREFIX);
}

export function hasDummyUser(username: string): boolean {
	return users.some((u) => u.username === username);
}

export function dummyLogin(username: string, password: string): { access_token: string } | null {
	const acc = users.find((a) => a.username === username && a.active);
	if (!acc) return null;
	if (acc.password !== password) throw new MockApiError(401, 'invalid_credentials');
	return { access_token: `${DUMMY_TOKEN_PREFIX}${acc.username}` };
}

// Mutable in-memory store seeded from data.json so interactive actions work during preview.
let office: Office = { ...dummyOffice };
let absenceTypes: AbsenceType[] = dummyAbsenceTypes.map((t) => ({ ...t }));
let holidays: Holiday[] = dummyHolidays.map((h) => ({ ...h }));
let users: (UserListItem & { password: string; remaining_leave: number })[] = dummyUsers.map((u) => {
	const r = raw.users.find((x) => x.id === u.id)!;
	return { ...u, password: r.password, remaining_leave: r.remaining_leave };
});
let submissions: NamedSubmission[] = dummySubmissions.map((s) => ({ ...s }));
const approvalSteps = new Map<number, ApprovalStep[]>(
	Object.entries(dummyApprovalSteps).map(([id, list]) => [Number(id), list.map((st) => ({ ...st }))])
);
const attendanceToday = new Map<number, Attendance | null>(
	Object.entries(raw.attendance_today).map(([id, att]) => [
		Number(id),
		att ? { ...att, mode: att.mode as 'wfo' | 'wfh' } : null
	])
);
let reports: ReportSnapshot[] = dummyReports.map((r) => ({ ...r }));
let nextSubId = Math.max(100, ...submissions.map((s) => s.id)) + 1;
let nextUserId = Math.max(10, ...users.map((u) => u.id)) + 1;
let nextTypeId = Math.max(10, ...absenceTypes.map((t) => t.id)) + 1;
let nextReportId = Math.max(10, ...reports.map((r) => r.id)) + 1;

function currentUser(token: string | null) {
	if (!isDummyToken(token)) throw new MockApiError(401, 'login_required');
	const username = token!.slice(DUMMY_TOKEN_PREFIX.length);
	const user = users.find((u) => u.username === username && u.active);
	if (!user) throw new MockApiError(401, 'invalid_session');
	return user;
}

const nameOf = (id: number | null) => (id ? (users.find((u) => u.id === id)?.name ?? null) : null);

function syncUserDerived() {
	const counts = new Map<number, number>();
	for (const u of users) {
		if (u.active && u.supervisor_id) counts.set(u.supervisor_id, (counts.get(u.supervisor_id) ?? 0) + 1);
	}
	for (const u of users) {
		u.supervisor_name = nameOf(u.supervisor_id);
		u.reports = counts.get(u.id) ?? 0;
	}
}

function paginate<T>(all: T[], params: URLSearchParams) {
	const limit = Math.max(1, Number(params.get('limit')) || 20);
	const offset = Math.max(0, Number(params.get('offset')) || 0);
	return { items: all.slice(offset, offset + limit), total: all.length };
}

function dayStateFor(userId: number, day: string): { state: DayState; absence: string | null; att: Attendance | null } {
	const today = todayISO();
	const att = day === today || day === raw.reference_date ? (attendanceToday.get(userId) ?? null) : null;
	const abs = submissions.find(
		(s) => s.user_id === userId && s.kind === 'absence' && s.status === 'approved' && (s.work_date === day || (day === today && s.work_date === raw.reference_date))
	);
	if (abs) return { state: 'leave', absence: abs.absence_type_name ?? 'Izin', att };
	if (att?.check_in) return { state: att.late_minutes > 0 ? 'late' : 'present', absence: null, att };
	return { state: 'missing', absence: null, att };
}

function countStates(rows: { state: DayState }[]): StateCounts {
	const counts: StateCounts = { everyone: rows.length, missing: 0, late: 0, present: 0, leave: 0 };
	for (const r of rows) counts[r.state]++;
	return counts;
}

const followupRank: Record<DayState, number> = { missing: 0, late: 1, leave: 2, present: 3 };

function approvalsFor(userId: number): { pending: PendingApproval[]; decided: DecidedApproval[] } {
	const pending: PendingApproval[] = [];
	const decided: DecidedApproval[] = [];
	for (const sub of submissions) {
		const steps = approvalSteps.get(sub.id) ?? [];
		for (const st of steps) {
			if (st.approver_id !== userId) continue;
			if (st.status === 'approved' || st.status === 'rejected') {
				decided.push({
					...sub,
					step: st.step,
					stage: st.stage,
					decision: st.status,
					decided_at: st.decided_at
				});
			} else if (sub.status === 'pending') {
				const priorDone = steps.filter((p) => p.step < st.step).every((p) => p.status === 'approved');
				if (priorDone) pending.push({ ...sub, step: st.step, stage: st.stage });
			}
		}
	}
	return { pending, decided };
}

function matchSearch(q: string, ...fields: (string | null | undefined)[]) {
	const needle = q.trim().toLowerCase();
	if (!needle) return true;
	return fields.some((f) => f?.toLowerCase().includes(needle));
}

function buildStepsForSubmission(targetUserId: number, subId: number, isSupervisorFiledOvertime: boolean): ApprovalStep[] {
	const target = users.find((u) => u.id === targetUserId)!;
	const topHrd = users.find((u) => u.role === 'hrd' && u.supervisor_id == null && u.active) ?? users.find((u) => u.role === 'hrd' && u.active);
	const hrdId = topHrd?.id ?? null;
	const steps: ApprovalStep[] = [];

	if (!isSupervisorFiledOvertime && target.supervisor_id && target.supervisor_id !== hrdId) {
		steps.push({
			submission_id: subId,
			step: 1,
			stage: 'supervisor',
			approver_id: target.supervisor_id,
			approver_name: nameOf(target.supervisor_id),
			status: 'pending',
			decided_by: null,
			decided_by_name: null,
			decided_at: null
		});
	}

	steps.push({
		submission_id: subId,
		step: steps.length + 1,
		stage: 'hrd',
		approver_id: hrdId,
		approver_name: nameOf(hrdId),
		status: 'pending',
		decided_by: null,
		decided_by_name: null,
		decided_at: null
	});

	return steps;
}

export async function mockRequest(method: string, fullPath: string, body: unknown, token: string | null): Promise<unknown> {
	const [pathname, queryStr = ''] = fullPath.split('?');
	const params = new URLSearchParams(queryStr);

	if (method === 'POST' && pathname === '/auth/login') {
		const b = (body ?? {}) as { username?: string; password?: string };
		const res = dummyLogin(b.username ?? '', b.password ?? '');
		if (!res) throw new MockApiError(401, 'invalid_credentials');
		return res;
	}

	if (method === 'POST' && pathname === '/auth/logout') return undefined;

	const me = currentUser(token);

	if (method === 'GET' && pathname === '/me') {
		const { password: _, remaining_leave: __, device_bound: ___, reports: ____, ...profile } = me;
		return profile;
	}

	if (method === 'PUT' && pathname === '/me/password') {
		const b = body as { current_password?: string; new_password?: string };
		if (b.current_password !== me.password) throw new MockApiError(400, 'invalid_credentials');
		me.password = b.new_password ?? me.password;
		return undefined;
	}

	if (method === 'GET' && pathname === '/office') return { ...office };
	if (method === 'PUT' && pathname === '/office') {
		if (me.role !== 'admin' && me.role !== 'hrd') throw new MockApiError(403, 'manager_required');
		office = { ...office, ...(body as Office) };
		return { ...office };
	}

	if (method === 'GET' && pathname === '/absence-types') return absenceTypes.map((t) => ({ ...t }));
	if (method === 'POST' && pathname === '/absence-types') {
		if (me.role !== 'admin' && me.role !== 'hrd') throw new MockApiError(403, 'manager_required');
		const b = body as { name: string; cut_annual_leave: boolean };
		const item: AbsenceType = { id: nextTypeId++, seed_key: null, name: b.name, cut_annual_leave: !!b.cut_annual_leave, active: true };
		absenceTypes.push(item);
		return item;
	}
	const typeMatch = /^\/absence-types\/(\d+)$/.exec(pathname);
	if (method === 'PUT' && typeMatch) {
		if (me.role !== 'admin' && me.role !== 'hrd') throw new MockApiError(403, 'manager_required');
		const id = Number(typeMatch[1]);
		const t = absenceTypes.find((x) => x.id === id);
		if (!t) throw new MockApiError(404, 'not found');
		Object.assign(t, body as Partial<AbsenceType>);
		return { ...t };
	}

	if (method === 'GET' && pathname === '/holidays') {
		const yr = params.get('year') ?? '';
		const filtered = holidays.filter((h) => !yr || h.work_date.startsWith(yr)).sort((a, b) => a.work_date.localeCompare(b.work_date));
		return paginate(filtered, params);
	}
	const holidayMatch = /^\/holidays\/(\d{4}-\d{2}-\d{2})$/.exec(pathname);
	if (holidayMatch) {
		if (me.role !== 'admin' && me.role !== 'hrd') throw new MockApiError(403, 'manager_required');
		const work_date = holidayMatch[1];
		if (method === 'PUT') {
			const { name } = body as { name: string };
			const existing = holidays.find((h) => h.work_date === work_date);
			if (existing) existing.name = name;
			else holidays.push({ work_date, name });
			return { work_date, name };
		}
		if (method === 'DELETE') {
			holidays = holidays.filter((h) => h.work_date !== work_date);
			return undefined;
		}
	}

	if (method === 'GET' && pathname === '/attendance/today') {
		return { attendance: attendanceToday.get(me.id) ?? null };
	}
	if (method === 'POST' && pathname === '/attendance/check-in') {
		const b = body as { mode?: 'wfo' | 'wfh' };
		const mode = b.mode ?? 'wfo';
		if (mode === 'wfh' && !me.can_wfh) throw new MockApiError(403, 'wfh_disabled');
		const now = new Date();
		const att: Attendance = {
			user_id: me.id,
			work_date: todayISO(),
			mode,
			check_in: now.toISOString(),
			check_out: null,
			late_minutes: 0,
			required_minutes: 540
		};
		attendanceToday.set(me.id, att);
		return att;
	}
	if (method === 'POST' && pathname === '/attendance/check-out') {
		const cur = attendanceToday.get(me.id);
		if (!cur) throw new MockApiError(400, 'record_missing_or_invalid_state');
		cur.check_out = new Date().toISOString();
		return { ...cur };
	}

	if (method === 'GET' && pathname === '/attendance/monitor') {
		if (me.role !== 'admin' && me.role !== 'hrd') throw new MockApiError(403, 'manager_required');
		const date = params.get('date') || todayISO();
		const stateFilter = params.get('state') || '';
		const q = params.get('q') || '';
		const sort = params.get('sort') || 'followup';

		const baseRows: MonitorRow[] = users
			.filter((u) => u.active && matchSearch(q, u.name, u.supervisor_name))
			.map((u) => {
				const { state, absence, att } = dayStateFor(u.id, date);
				return {
					user_id: u.id,
					name: u.name,
					check_in: att?.check_in ?? null,
					check_out: att?.check_out ?? null,
					mode: att?.mode ?? null,
					absence,
					late_minutes: att?.late_minutes ?? 0,
					supervisor_name: u.supervisor_name,
					state
				};
			});

		const counts = countStates(baseRows);
		const filtered = baseRows.filter((r) => !stateFilter || r.state === stateFilter);
		filtered.sort((a, b) => {
			if (sort === 'name') return a.name.localeCompare(b.name, 'id');
			if (sort === 'check_in') return (a.check_in ?? '9').localeCompare(b.check_in ?? '9');
			if (sort === 'late') return b.late_minutes - a.late_minutes || a.name.localeCompare(b.name, 'id');
			return followupRank[a.state] - followupRank[b.state] || a.name.localeCompare(b.name, 'id');
		});

		return { ...paginate(filtered, params), counts };
	}

	if (method === 'GET' && pathname === '/leave-balance') {
		return { year: Number(todayISO().slice(0, 4)), remaining: me.remaining_leave };
	}

	if (method === 'GET' && pathname === '/leave-balances') {
		const balances: EmployeeBalance[] = users.filter((u) => u.active).map((u) => ({ user_id: u.id, name: u.name, remaining: u.remaining_leave }));
		return paginate(balances, params);
	}

	if (method === 'GET' && pathname === '/recap') {
		const data = getUserDummyData(me.id);
		return data ? data.recap : ({ summary: [], details: [] } satisfies Recap);
	}

	if (method === 'GET' && pathname === '/team') {
		const q = params.get('q') || '';
		const stateFilter = params.get('state') || '';
		const sort = params.get('sort') || 'followup';
		const today = todayISO();

		const baseRows: TeamMember[] = users
			.filter((u) => u.active && u.supervisor_id === me.id && matchSearch(q, u.name, u.username))
			.map((u) => {
				const { state, absence, att } = dayStateFor(u.id, today);
				return {
					id: u.id,
					username: u.username,
					name: u.name,
					role: u.role,
					check_in: att?.check_in ?? null,
					check_out: att?.check_out ?? null,
					late_minutes: att?.late_minutes ?? 0,
					absence,
					reports: u.reports,
					state
				};
			});

		const counts = countStates(baseRows);
		const filtered = baseRows.filter((m) => {
			if (!stateFilter) return true;
			if (stateFilter === 'attended') return m.state === 'present' || m.state === 'late';
			return m.state === stateFilter;
		});
		filtered.sort((a, b) =>
			sort === 'name'
				? a.name.localeCompare(b.name, 'id')
				: followupRank[a.state] - followupRank[b.state] || a.name.localeCompare(b.name, 'id')
		);
		return { ...paginate(filtered, params), counts };
	}

	if (method === 'GET' && pathname === '/submissions') {
		const scope = params.get('scope') || 'mine';
		const kind = params.get('kind') || '';
		const status = params.get('status') || '';
		const from = params.get('from') || '';
		const to = params.get('to') || '';
		const q = params.get('q') || '';
		const sort = params.get('sort') || 'newest';

		const filtered = submissions.filter((s) => {
			if (scope === 'mine' && s.user_id !== me.id) return false;
			if (scope === 'filed' && s.submitted_by !== me.id) return false;
			if (kind && s.kind !== kind) return false;
			if (status && s.status !== status) return false;
			if (from && s.work_date < from) return false;
			if (to && s.work_date > to) return false;
			return matchSearch(q, s.user_name, s.reason, s.absence_type_name);
		});

		filtered.sort((a, b) => {
			if (sort === 'oldest') return (a.created_at ?? '').localeCompare(b.created_at ?? '');
			if (sort === 'work_date') return b.work_date.localeCompare(a.work_date);
			return (b.created_at ?? '').localeCompare(a.created_at ?? '');
		});
		return paginate(filtered, params);
	}

	if (method === 'POST' && pathname === '/submissions') {
		const b = body as { kind: Kind; user_id?: number; work_date: string; reason: string; attachment?: string; absence_type_id?: number };
		const targetId = b.user_id ?? me.id;
		const target = users.find((u) => u.id === targetId);
		if (!target) throw new MockApiError(404, 'user_not_found');
		const absType = b.absence_type_id ? absenceTypes.find((t) => t.id === b.absence_type_id) : undefined;
		const id = nextSubId++;
		const created: NamedSubmission = {
			id,
			user_id: targetId,
			kind: b.kind,
			work_date: b.work_date,
			status: 'pending',
			absence_type_id: b.kind === 'absence' ? (b.absence_type_id ?? null) : null,
			reason: b.reason,
			attachment: b.attachment ?? '',
			cut_leave: !!absType?.cut_annual_leave,
			reviewed_by: null,
			reviewed_at: null,
			overtime_start: null,
			overtime_end: null,
			created_at: new Date().toISOString(),
			submitted_by: me.id,
			user_name: target.name,
			submitted_by_name: me.name,
			absence_type_name: absType?.name ?? null
		};
		submissions.unshift(created);
		approvalSteps.set(id, buildStepsForSubmission(targetId, id, b.kind === 'overtime' && b.user_id !== undefined));
		return created;
	}

	const subStepsMatch = /^\/submissions\/(\d+)\/approvals$/.exec(pathname);
	if (method === 'GET' && subStepsMatch) {
		return approvalSteps.get(Number(subStepsMatch[1])) ?? [];
	}

	const subDecisionMatch = /^\/submissions\/(\d+)\/decision$/.exec(pathname);
	if (method === 'POST' && subDecisionMatch) {
		const id = Number(subDecisionMatch[1]);
		const sub = submissions.find((s) => s.id === id);
		if (!sub) throw new MockApiError(404, 'not found');
		const { status } = body as { status: 'approved' | 'rejected' | 'cancelled' };
		const now = new Date().toISOString();

		if (status === 'cancelled') {
			sub.status = 'cancelled';
			return sub;
		}

		const steps = approvalSteps.get(id) ?? [];
		const currentStep = steps.find((st) => st.status === 'pending' && st.approver_id === me.id);
		if (currentStep) {
			currentStep.status = status;
			currentStep.decided_by = me.id;
			currentStep.decided_by_name = me.name;
			currentStep.decided_at = now;
		}

		if (status === 'rejected') {
			sub.status = 'rejected';
			sub.reviewed_by = me.id;
			sub.reviewed_at = now;
		} else if (steps.every((st) => st.status === 'approved')) {
			sub.status = 'approved';
			sub.reviewed_by = me.id;
			sub.reviewed_at = now;
			if (sub.cut_leave) {
				const u = users.find((x) => x.id === sub.user_id);
				if (u && u.remaining_leave > 0) u.remaining_leave--;
			}
		} else {
			sub.reviewed_by = me.id;
			sub.reviewed_at = now;
		}
		return sub;
	}

	if (method === 'POST' && pathname === '/overtime/start') {
		const ot = submissions.find((s) => s.user_id === me.id && s.kind === 'overtime' && s.status === 'approved' && !s.overtime_start);
		if (!ot) throw new MockApiError(400, 'record_missing_or_invalid_state');
		ot.overtime_start = new Date().toISOString();
		return ot;
	}

	const otEndMatch = /^\/overtime\/(\d+)\/end$/.exec(pathname);
	if (method === 'POST' && otEndMatch) {
		const ot = submissions.find((s) => s.id === Number(otEndMatch[1]) && s.user_id === me.id);
		if (!ot || !ot.overtime_start) throw new MockApiError(400, 'record_missing_or_invalid_state');
		ot.overtime_end = new Date().toISOString();
		return ot;
	}

	if (method === 'GET' && pathname === '/approvals') {
		const kind = params.get('kind') || '';
		const q = params.get('q') || '';
		const sort = params.get('sort') || 'oldest';
		const { pending } = approvalsFor(me.id);
		const filtered = pending.filter((p) => (!kind || p.kind === kind) && matchSearch(q, p.user_name, p.reason, p.absence_type_name));
		filtered.sort((a, b) => {
			if (sort === 'newest') return (b.created_at ?? '').localeCompare(a.created_at ?? '');
			if (sort === 'work_date') return a.work_date.localeCompare(b.work_date);
			return (a.created_at ?? '').localeCompare(b.created_at ?? '');
		});
		return paginate(filtered, params);
	}

	if (method === 'GET' && pathname === '/approvals/decided') {
		const kind = params.get('kind') || '';
		const decision = params.get('decision') || '';
		const q = params.get('q') || '';
		const { decided } = approvalsFor(me.id);
		const filtered = decided.filter(
			(d) => (!kind || d.kind === kind) && (!decision || d.decision === decision) && matchSearch(q, d.user_name, d.reason, d.absence_type_name)
		);
		return paginate(filtered, params);
	}

	if (method === 'GET' && pathname === '/users') {
		const active = params.get('active');
		const role = params.get('role') || '';
		const sup = params.get('supervisor_id');
		const q = params.get('q') || '';
		const sort = params.get('sort') || 'name';

		const filtered = users.filter((u) => {
			if (active === 'true' && !u.active) return false;
			if (active === 'false' && u.active) return false;
			if (role && u.role !== role) return false;
			if (sup === '0' && u.supervisor_id !== null) return false;
			if (sup && sup !== '0' && u.supervisor_id !== Number(sup)) return false;
			return matchSearch(q, u.name, u.username, u.email, u.user_code);
		});
		filtered.sort((a, b) => (sort === 'newest' ? b.id - a.id : a.name.localeCompare(b.name, 'id')));
		return paginate(
			filtered.map(({ password: _, remaining_leave: __, ...u }) => u),
			params
		);
	}

	if (method === 'GET' && pathname === '/users/hierarchy') {
		return users
			.filter((u) => u.active && (u.supervisor_id !== null || u.reports > 0))
			.map((u) => ({ id: u.id, name: u.name, role: u.role, supervisor_id: u.supervisor_id }));
	}

	const userMatch = /^\/users\/(\d+)$/.exec(pathname);
	if (userMatch) {
		const id = Number(userMatch[1]);
		const u = users.find((x) => x.id === id);
		if (!u) throw new MockApiError(404, 'user_not_found');
		if (method === 'GET') {
			const { password: _, remaining_leave: __, device_bound: ___, reports: ____, ...profile } = u;
			return profile;
		}
		if (method === 'PUT') {
			const patch = body as Partial<UserListItem>;
			Object.assign(u, patch);
			syncUserDerived();
			return u;
		}
	}

	if (method === 'POST' && pathname === '/users') {
		if (me.role !== 'admin') throw new MockApiError(403, 'admin_required');
		const b = body as Partial<UserListItem> & { username: string; password: string };
		if (users.some((x) => x.username === b.username || x.email === b.email)) throw new MockApiError(409, 'already_exists');
		const created = {
			id: nextUserId++,
			username: b.username,
			password: b.password,
			name: b.name ?? b.username,
			email: b.email ?? '',
			role: (b.role ?? 'karyawan') as Role,
			can_wfh: !!b.can_wfh,
			active: true,
			device_required: b.device_required ?? true,
			device_bound: false,
			user_code: b.user_code || null,
			phone: b.phone ?? '',
			address: b.address ?? '',
			description: b.description ?? '',
			started_work_at: b.started_work_at || null,
			profile_picture: null,
			supervisor_id: b.supervisor_id ?? null,
			supervisor_name: nameOf(b.supervisor_id ?? null),
			reports: 0,
			remaining_leave: office.annual_leave
		};
		users.push(created);
		syncUserDerived();
		return created;
	}

	const userDevMatch = /^\/users\/(\d+)\/device$/.exec(pathname);
	if (method === 'DELETE' && userDevMatch) {
		const u = users.find((x) => x.id === Number(userDevMatch[1]));
		if (!u) throw new MockApiError(404, 'user_not_found');
		u.device_bound = false;
		return undefined;
	}

	const userPwMatch = /^\/users\/(\d+)\/password$/.exec(pathname);
	if (method === 'PUT' && userPwMatch) {
		const u = users.find((x) => x.id === Number(userPwMatch[1]));
		if (!u) throw new MockApiError(404, 'user_not_found');
		u.password = (body as { new_password: string }).new_password;
		return undefined;
	}

	if (method === 'GET' && pathname === '/reports') {
		const start = params.get('start_date') || '';
		const end = params.get('end_date') || '';
		const year = params.get('year') || '';
		const filtered = reports.filter((r) => {
			if (start && r.start_date !== start) return false;
			if (end && r.end_date !== end) return false;
			if (year && !r.start_date.startsWith(year) && !r.end_date.startsWith(year)) return false;
			return true;
		});
		const rows: Report[] = filtered.map(({ data: _, ...r }) => r);
		return paginate(rows, params);
	}

	if (method === 'POST' && pathname === '/reports') {
		const b = body as { month: string; title: string };
		const p = cutoffPeriod(b.month, office.cutoff_day);
		const snap: ReportSnapshot = {
			id: nextReportId++,
			title: b.title,
			start_date: p.start,
			end_date: p.end,
			generated_at: new Date().toISOString(),
			generated_by: me.id,
			generated_by_name: me.name,
			data: reports[0]?.data ?? null
		};
		reports = [snap, ...reports.filter((r) => r.start_date !== p.start || r.end_date !== p.end)];
		return { id: snap.id };
	}

	const reportMatch = /^\/reports\/(\d+)$/.exec(pathname);
	if (method === 'GET' && reportMatch) {
		const r = reports.find((x) => x.id === Number(reportMatch[1]));
		if (!r) throw new MockApiError(404, 'not found');
		return r;
	}

	if (method === 'POST' && pathname === '/uploads') {
		const f = body instanceof FormData ? (body.get('file') as File | null) : null;
		return { id: f ? `demo-${Date.now()}-${f.name}` : `demo-${Date.now()}.pdf` };
	}

	throw new MockApiError(404, 'not found');
}

export function mockDownload(path: string, filename: string, token: string | null): Blob {
	currentUser(token);
	const content = `Hadirku Demo Export\nPath: ${path}\nFile: ${filename}\nGenerated: ${new Date().toISOString()}\n`;
	return new Blob([content], { type: 'text/plain;charset=utf-8' });
}
