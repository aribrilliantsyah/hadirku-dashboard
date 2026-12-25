// Saved monthly recap snapshots and Excel export endpoints.
import { buildQuery, downloadFile, ENDPOINTS, http } from '#lib/api/index.js';
import type { GenerateReportPayload, GenerateReportResponse, Page, Recap, Report } from '#lib/types/index.js';

export const reportService = {
	endpoint: ENDPOINTS.reports.root,
	async findByPeriod(start: string, end: string): Promise<{ report: Report; data: Recap } | null> {
		const found = await http.get<Page<Report>>(
			buildQuery(ENDPOINTS.reports.root, { start_date: start, end_date: end, limit: 1 })
		);
		const report = found.items[0];
		if (!report) return null;
		const snapshot = await http.get<{ data: Recap }>(ENDPOINTS.reports.byId(report.id));
		return { report, data: snapshot.data };
	},
	generate: (payload: GenerateReportPayload) =>
		http.post<GenerateReportResponse>(ENDPOINTS.reports.root, payload),
	exportExcel: (reportId: number, filename: string) =>
		downloadFile(ENDPOINTS.reports.export(reportId), filename)
};
