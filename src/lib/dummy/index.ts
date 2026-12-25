import raw from './data.json';
import { minutesBetween } from '#lib/utils/format.js';
import type {
	AbsenceType,
	ApprovalStep,
	Attendance,
	DayState,
	DecidedApproval,
	EmployeeBalance,
	HierarchyNode,
	Holiday,
	Kind,
	Me,
	MonitorRow,
	NamedSubmission,
	Office,
	PendingApproval,
	PersonalSummary,
	Recap,
	RecapDay,
	ReportSnapshot,
	Role,
	StateCounts,
	Status,
	Summary,
	TeamMember,
	UserListItem
} from '#lib/types/index.js';

export interface DummyCredential {
	id: number;
	username: string;
	password: string;
	name: string;
	role: Role;
	quick_label: string | null;
	quick_note: string;
}

export interface UserDummyData {
	credentials: DummyCredential;
	me: Me;
	office: Office;
	absenceTypes: AbsenceType[];
	holidays: Holiday[];
	attendanceToday: Attendance | null;
	attendanceHistory: Attendance[];
	leaveBalance: { year: number; remaining: number };
	personalSummary: PersonalSummary;
	mySubmissions: NamedSubmission[];
	approvalStepsBySubmission: Record<number, ApprovalStep[]>;
	recap: Recap;
	team: { items: TeamMember[]; counts: StateCounts };
	filedOvertime: NamedSubmission[];
	pendingApprovals: PendingApproval[];
	decidedApprovals: DecidedApproval[];
	monitorRows: { items: MonitorRow[]; counts: StateCounts } | null;
	leaveBalances: EmployeeBalance[] | null;
	reports: ReportSnapshot[] | null;
	users: UserListItem[] | null;
	hierarchy: HierarchyNode[] | null;
}

const referenceDate = raw.reference_date;
const referenceYear = Number(referenceDate.slice(0, 4));
const holidaySet = new Set(raw.holidays.map((h) => h.work_date));

export const dummyOffice: Office = raw.office;
export const dummyAbsenceTypes: AbsenceType[] = raw.absence_types;
export const dummyHolidays: Holiday[] = raw.holidays;

const userById = new Map(raw.users.map((u) => [u.id, u]));
const absenceTypeById = new Map(dummyAbsenceTypes.map((t) => [t.id, t]));
const reportCountById = new Map<number, number>();
for (const u of raw.users) {
	if (u.supervisor_id) reportCountById.set(u.supervisor_id, (reportCountById.get(u.supervisor_id) ?? 0) + 1);
}

const nameOf = (id: number | null) => (id ? (userById.get(id)?.name ?? null) : null);

export const dummyUsers: UserListItem[] = raw.users.map((u) => ({
	id: u.id,
	username: u.username,
	name: u.name,
	email: u.email,
	role: u.role as Role,
	can_wfh: u.can_wfh,
	active: u.active,
	device_required: u.device_required,
	user_code: u.user_code,
	phone: u.phone,
	address: u.address,
	description: u.description,
	started_work_at: u.started_work_at,
	profile_picture: u.profile_picture,
	supervisor_id: u.supervisor_id,
	supervisor_name: nameOf(u.supervisor_id),
	device_bound: u.device_bound,
	reports: reportCountById.get(u.id) ?? 0
}));

export const dummyHierarchy: HierarchyNode[] = dummyUsers
	.filter((u) => u.supervisor_id !== null || u.reports > 0)
	.map((u) => ({ id: u.id, name: u.name, role: u.role, supervisor_id: u.supervisor_id }));

export const dummyAccounts: DummyCredential[] = raw.users.map((u) => ({
	id: u.id,
	username: u.username,
	password: u.password,
	name: u.name,
	role: u.role as Role,
	quick_label: u.quick_label,
	quick_note: u.quick_note
}));

// Primary 4 demo roles shown as quick-pick buttons on the login screen.
export const quickLoginAccounts: DummyCredential[] = dummyAccounts.filter((a) => a.quick_label !== null);

export const dummySubmissions: NamedSubmission[] = raw.submissions.map((s) => ({
	...s,
	kind: s.kind as Kind,
	status: s.status as Status,
	user_name: nameOf(s.user_id) ?? '-',
	submitted_by_name: nameOf(s.submitted_by) ?? '-',
	absence_type_name: s.absence_type_id ? (absenceTypeById.get(s.absence_type_id)?.name ?? null) : null
}));

export const dummyApprovalSteps: Record<number, ApprovalStep[]> = Object.fromEntries(
	Object.entries(raw.approval_steps).map(([subId, steps]) => [
		Number(subId),
		steps.map((st) => ({
			...st,
			stage: st.stage as 'supervisor' | 'hrd',
			status: st.status as 'pending' | 'approved' | 'rejected',
			approver_name: nameOf(st.approver_id),
			decided_by_name: nameOf(st.decided_by)
		}))
	])
);

const todayAttendanceMap = new Map<number, Attendance | null>(
	Object.entries(raw.attendance_today).map(([id, att]) => [
		Number(id),
		att ? { ...att, mode: att.mode as 'wfo' | 'wfh' } : null
	])
);

const historyAttendanceMap = new Map<number, Attendance[]>(
	Object.entries(raw.attendance_history).map(([id, list]) => [
		Number(id),
		list.map((att) => ({ ...att, mode: att.mode as 'wfo' | 'wfh' }))
	])
);

function approvedAbsenceOn(userId: number, day: string): string | null {
	const found = dummySubmissions.find(
		(s) => s.user_id === userId && s.kind === 'absence' && s.status === 'approved' && s.work_date === day
	);
	return found ? (found.absence_type_name ?? 'Izin') : null;
}

function dayStateFor(userId: number, day: string): { state: DayState; absence: string | null; att: Attendance | null } {
	const att = day === referenceDate ? (todayAttendanceMap.get(userId) ?? null) : null;
	const absence = approvedAbsenceOn(userId, day);
	if (absence) return { state: 'leave', absence, att };
	if (att?.check_in) return { state: att.late_minutes > 0 ? 'late' : 'present', absence: null, att };
	return { state: 'missing', absence: null, att };
}

function countStates(rows: { state: DayState }[]): StateCounts {
	const counts: StateCounts = { everyone: rows.length, missing: 0, late: 0, present: 0, leave: 0 };
	for (const r of rows) counts[r.state]++;
	return counts;
}

export const dummyMonitorRows: MonitorRow[] = dummyUsers.map((u) => {
	const { state, absence, att } = dayStateFor(u.id, referenceDate);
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

export const dummyLeaveBalances: EmployeeBalance[] = raw.users.map((u) => ({
	user_id: u.id,
	name: u.name,
	remaining: u.remaining_leave
}));

// Build per-user recap rows across recent workdays (2026-12-21..2026-12-24).
const recentDays = ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24'];

function buildUserRecap(userId: number): Recap {
	const user = userById.get(userId)!;
	const records = [
		...(todayAttendanceMap.get(userId) ? [todayAttendanceMap.get(userId)!] : []),
		...(historyAttendanceMap.get(userId) ?? [])
	];
	const byDate = new Map(records.map((r) => [r.work_date, r]));
	const approvedSubs = dummySubmissions.filter((s) => s.user_id === userId && s.status === 'approved');

	const details: RecapDay[] = recentDays.map((day) => {
		const att = byDate.get(day) ?? null;
		const abs = approvedSubs.find((s) => s.kind === 'absence' && s.work_date === day);
		const ot = approvedSubs.find((s) => s.kind === 'overtime' && s.work_date === day);
		const workday = !holidaySet.has(day);
		const workedMinutes = minutesBetween(att?.check_in ?? null, att?.check_out ?? null);
		return {
			user_id: user.id,
			name: user.name,
			work_date: day,
			mode: att?.mode ?? '',
			check_in: att?.check_in ?? null,
			check_out: att?.check_out ?? null,
			late_minutes: att?.late_minutes ?? 0,
			workday,
			full_time: workedMinutes >= 540,
			annual_leave: abs?.absence_type_id === 1,
			absence: abs?.absence_type_name ?? '',
			overtime_start: ot?.overtime_start ?? null,
			overtime_end: ot?.overtime_end ?? null
		};
	});

	const absenceTypes: Record<string, number> = {};
	let present = 0;
	let wfh = 0;
	let wfo = 0;
	let late = 0;
	let approvedAbsences = 0;
	let workingDays = 0;
	let unexcused = 0;
	let fullTime = 0;
	let annualLeave = 0;
	let sick = 0;
	let otherAbsence = 0;
	let overtimeMinutes = 0;

	for (const d of details) {
		if (d.workday) workingDays++;
		if (d.absence) {
			approvedAbsences++;
			absenceTypes[d.absence] = (absenceTypes[d.absence] ?? 0) + 1;
			if (d.annual_leave) annualLeave++;
			else if (d.absence === 'Sakit') sick++;
			else otherAbsence++;
		} else if (d.check_in) {
			present++;
			if (d.mode === 'wfh') wfh++;
			else wfo++;
			if (d.late_minutes > 0) late++;
			if (d.full_time) fullTime++;
		} else if (d.workday) {
			unexcused++;
		}
		overtimeMinutes += minutesBetween(d.overtime_start, d.overtime_end);
	}

	const summary: Summary = {
		user_id: user.id,
		name: user.name,
		present,
		wfh,
		wfo,
		late,
		approved_absences: approvedAbsences,
		working_days: workingDays,
		unexcused,
		full_time: fullTime,
		annual_leave: annualLeave,
		sick,
		other_absence: otherAbsence,
		absence_types: absenceTypes,
		overtime_minutes: overtimeMinutes
	};

	return { summary: [summary], details };
}

function buildCombinedRecap(): Recap {
	const recaps = dummyUsers.map((u) => buildUserRecap(u.id));
	return {
		summary: recaps.flatMap((r) => r.summary),
		details: recaps.flatMap((r) => r.details)
	};
}

export const dummyReports: ReportSnapshot[] = raw.reports.map((r, i) => ({
	...r,
	data: i === 0 ? buildCombinedRecap() : null
}));

function approvalsFor(userId: number): { pending: PendingApproval[]; decided: DecidedApproval[] } {
	const pending: PendingApproval[] = [];
	const decided: DecidedApproval[] = [];

	for (const sub of dummySubmissions) {
		const steps = dummyApprovalSteps[sub.id] ?? [];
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
				continue;
			}

			// A step is waiting for this user only when the submission is pending and prior steps are approved.
			const priorDone = steps.filter((p) => p.step < st.step).every((p) => p.status === 'approved');
			if (sub.status === 'pending' && priorDone) {
				pending.push({
					...sub,
					step: st.step,
					stage: st.stage
				});
			}
		}
	}

	return { pending, decided };
}

export function getUserDummyData(userIdOrUsername: number | string): UserDummyData | null {
	const rawUser =
		typeof userIdOrUsername === 'number'
			? userById.get(userIdOrUsername)
			: raw.users.find((u) => u.username === userIdOrUsername);
	if (!rawUser) return null;

	const user = dummyUsers.find((u) => u.id === rawUser.id)!;
	const credentials = dummyAccounts.find((a) => a.id === rawUser.id)!;
	const mySubmissions = dummySubmissions.filter((s) => s.user_id === user.id);
	const filedOvertime = dummySubmissions.filter(
		(s) => s.kind === 'overtime' && s.submitted_by === user.id && s.user_id !== user.id
	);

	const approvalStepsBySubmission: Record<number, ApprovalStep[]> = {};
	for (const s of [...mySubmissions, ...filedOvertime]) {
		if (dummyApprovalSteps[s.id]) approvalStepsBySubmission[s.id] = dummyApprovalSteps[s.id];
	}

	const directReports = dummyUsers.filter((u) => u.supervisor_id === user.id);
	const teamItems: TeamMember[] = directReports.map((m) => {
		const { state, absence, att } = dayStateFor(m.id, referenceDate);
		return {
			id: m.id,
			username: m.username,
			name: m.name,
			role: m.role,
			check_in: att?.check_in ?? null,
			check_out: att?.check_out ?? null,
			late_minutes: att?.late_minutes ?? 0,
			absence,
			reports: m.reports,
			state
		};
	});

	const { pending, decided } = approvalsFor(user.id);
	for (const item of [...pending, ...decided]) {
		if (dummyApprovalSteps[item.id]) approvalStepsBySubmission[item.id] = dummyApprovalSteps[item.id];
	}

	const isManager = user.role === 'admin' || user.role === 'hrd';
	const isAdmin = user.role === 'admin';

	const personalSummary: PersonalSummary = {
		year: referenceYear,
		remaining_leave: rawUser.remaining_leave,
		approved_absence_days: mySubmissions.filter((s) => s.kind === 'absence' && s.status === 'approved').length,
		approved_overtime_days: mySubmissions.filter((s) => s.kind === 'overtime' && s.status === 'approved').length
	};

	const me: Me = {
		id: user.id,
		username: user.username,
		name: user.name,
		email: user.email,
		role: user.role,
		can_wfh: user.can_wfh,
		active: user.active,
		device_required: user.device_required,
		user_code: user.user_code,
		phone: user.phone,
		address: user.address,
		description: user.description,
		started_work_at: user.started_work_at,
		profile_picture: user.profile_picture,
		supervisor_id: user.supervisor_id,
		supervisor_name: user.supervisor_name
	};

	return {
		credentials,
		me,
		office: dummyOffice,
		absenceTypes: dummyAbsenceTypes,
		holidays: dummyHolidays,
		attendanceToday: todayAttendanceMap.get(user.id) ?? null,
		attendanceHistory: historyAttendanceMap.get(user.id) ?? [],
		leaveBalance: { year: referenceYear, remaining: rawUser.remaining_leave },
		personalSummary,
		mySubmissions,
		approvalStepsBySubmission,
		recap: buildUserRecap(user.id),
		team: { items: teamItems, counts: countStates(teamItems) },
		filedOvertime,
		pendingApprovals: pending,
		decidedApprovals: decided,
		monitorRows: isManager ? { items: dummyMonitorRows, counts: countStates(dummyMonitorRows) } : null,
		leaveBalances: isManager ? dummyLeaveBalances : null,
		reports: isManager ? dummyReports : null,
		users: isAdmin ? dummyUsers : null,
		hierarchy: isAdmin ? dummyHierarchy : null
	};
}

export const dummyByUsername: Record<string, UserDummyData> = Object.fromEntries(
	dummyAccounts.map((a) => [a.username, getUserDummyData(a.id)!])
);
