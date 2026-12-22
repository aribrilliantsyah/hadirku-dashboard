// Shapes follow internal/apidocs/openapi.json in Hadirku API.

export type Role = 'admin' | 'hrd' | 'karyawan';
export type Status = 'pending' | 'approved' | 'rejected' | 'cancelled';
export type Kind = 'absence' | 'overtime';

export interface Profile {
	id: number;
	username: string;
	name: string;
	email: string;
	role: Role;
	can_wfh: boolean;
	active: boolean;
	device_required: boolean;
	user_code: string | null;
	phone: string;
	address: string;
	description: string;
	started_work_at: string | null;
	profile_picture: string | null;
	supervisor_id: number | null;
}

export interface Me extends Profile {
	supervisor_name: string | null;
}

export interface Attendance {
	user_id: number;
	work_date: string;
	mode: 'wfo' | 'wfh';
	check_in: string | null;
	check_out: string | null;
	late_minutes: number;
	required_minutes: number;
}

export interface Submission {
	id: number;
	user_id: number;
	kind: Kind;
	work_date: string;
	status: Status;
	absence_type_id: number | null;
	reason: string;
	attachment: string;
	cut_leave: boolean;
	reviewed_by: number | null;
	reviewed_at: string | null;
	overtime_start: string | null;
	overtime_end: string | null;
	created_at: string | null;
	submitted_by: number;
}

export interface NamedSubmission extends Submission {
	user_name: string;
	submitted_by_name: string;
	absence_type_name: string | null;
}

export interface PendingApproval extends NamedSubmission {
	step: number;
	stage: 'supervisor' | 'hrd';
}

export interface DecidedApproval extends PendingApproval {
	decision: 'approved' | 'rejected';
	decided_at: string | null;
}

export interface ApprovalStep {
	submission_id: number;
	step: number;
	stage: 'supervisor' | 'hrd';
	approver_id: number | null;
	approver_name: string | null;
	status: 'pending' | 'approved' | 'rejected';
	decided_by: number | null;
	decided_by_name: string | null;
	decided_at: string | null;
}

export type DayState = 'missing' | 'late' | 'present' | 'leave';

// Counts per state under the current search, for the filter chips.
export interface StateCounts {
	everyone: number;
	missing: number;
	late: number;
	present: number;
	leave: number;
}

export interface TeamMember {
	id: number;
	username: string;
	name: string;
	role: Role;
	check_in: string | null;
	check_out: string | null;
	late_minutes: number;
	absence: string | null;
	reports: number;
	state: DayState;
}

export interface UserListItem extends Profile {
	supervisor_name: string | null;
	device_bound: boolean;
	reports: number;
}

export interface HierarchyNode {
	id: number;
	name: string;
	role: Role;
	supervisor_id: number | null;
}

export interface AbsenceType {
	id: number;
	seed_key: string | null;
	name: string;
	cut_annual_leave: boolean;
	active: boolean;
}

export interface Office {
	name: string;
	latitude: number;
	longitude: number;
	radius_m: number;
	annual_leave: number;
	cutoff_day: number;
	starts: string;
	ends: string;
}

export interface Holiday {
	work_date: string;
	name: string;
}

export interface MonitorRow {
	user_id: number;
	name: string;
	check_in: string | null;
	check_out: string | null;
	mode: 'wfo' | 'wfh' | null;
	absence: string | null;
	late_minutes: number;
	supervisor_name: string | null;
	state: DayState;
}

export interface Summary {
	user_id: number;
	name: string;
	present: number;
	wfh: number;
	wfo: number;
	late: number;
	approved_absences: number;
	working_days: number;
	unexcused: number;
	full_time: number;
	annual_leave: number;
	sick: number;
	other_absence: number;
	absence_types: Record<string, number>;
	overtime_minutes: number;
}

export interface RecapDay {
	user_id: number;
	name: string;
	work_date: string;
	mode: string;
	check_in: string | null;
	check_out: string | null;
	late_minutes: number;
	workday: boolean;
	full_time: boolean;
	annual_leave: boolean;
	absence: string;
	overtime_start: string | null;
	overtime_end: string | null;
}

export interface Recap {
	summary: Summary[];
	details: RecapDay[];
}

export interface Report {
	id: number;
	title: string;
	start_date: string;
	end_date: string;
	generated_at: string | null;
	generated_by: number;
	generated_by_name: string;
}

export interface ReportSnapshot extends Report {
	data: Recap | null;
}

export interface EmployeeBalance {
	user_id: number;
	name: string;
	remaining: number;
}

export interface PersonalSummary {
	year: number;
	remaining_leave: number;
	approved_absence_days: number;
	approved_overtime_days: number;
}
