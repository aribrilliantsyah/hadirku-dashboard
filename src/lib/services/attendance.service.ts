// Attendance, daily monitor, personal recap, and leave balance endpoints.
import { buildQuery, ENDPOINTS, http } from '#lib/api/index.js';
import type {
	Attendance,
	CheckInPayload,
	CheckOutPayload,
	EmployeeBalance,
	LeaveBalanceResponse,
	Page,
	Recap,
	TodayAttendanceResponse
} from '#lib/types/index.js';

export const attendanceService = {
	monitorEndpoint: ENDPOINTS.attendance.monitor,
	getToday: () => http.get<TodayAttendanceResponse>(ENDPOINTS.attendance.today),
	checkIn: (payload: CheckInPayload) => http.post<Attendance>(ENDPOINTS.attendance.checkIn, payload),
	checkOut: (payload: CheckOutPayload) => http.post<Attendance>(ENDPOINTS.attendance.checkOut, payload),
	getRecap: (month: string) => http.get<Recap>(buildQuery(ENDPOINTS.attendance.recap, { month })),
	getLeaveBalance: () => http.get<LeaveBalanceResponse>(ENDPOINTS.attendance.leaveBalance),
	getLeaveBalancesPage: (year: number, limit = 100, offset = 0) =>
		http.get<Page<EmployeeBalance>>(buildQuery(ENDPOINTS.attendance.leaveBalances, { year, limit, offset })),
	async getAllLeaveBalances(year: number): Promise<Map<number, number>> {
		const first = await attendanceService.getLeaveBalancesPage(year, 100, 0);
		const all = [...first.items];
		while (all.length < first.total) {
			const next = await attendanceService.getLeaveBalancesPage(year, 100, all.length);
			if (!next.items.length) break;
			all.push(...next.items);
		}
		return new Map(all.map((b) => [b.user_id, b.remaining]));
	}
};
