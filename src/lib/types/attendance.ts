// Attendance, daily monitor, recap, and leave balance contracts.
import type { DayState, WorkMode } from './common.js';

export interface Attendance {
	user_id: number;
	work_date: string;
	mode: WorkMode;
	check_in: string | null;
	check_out: string | null;
	late_minutes: number;
	required_minutes: number;
}

export interface TodayAttendanceResponse {
	attendance: Attendance | null;
}

export interface GeoCoords {
	latitude: number;
	longitude: number;
}

export interface CheckInPayload extends GeoCoords {
	mode: WorkMode;
}

export type CheckOutPayload = GeoCoords;

export interface MonitorRow {
	user_id: number;
	name: string;
	check_in: string | null;
	check_out: string | null;
	mode: WorkMode | null;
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

export interface LeaveBalanceResponse {
	year: number;
	remaining: number;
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
