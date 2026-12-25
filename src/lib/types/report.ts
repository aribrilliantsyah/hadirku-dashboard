// Monthly report snapshot & export contracts.
import type { Recap } from './attendance.js';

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

export interface GenerateReportPayload {
	/** Format: YYYY-MM */
	month: string;
	title: string;
}

export interface GenerateReportResponse {
	id: number;
}
