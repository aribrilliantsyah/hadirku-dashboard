// Absence/overtime submissions and multi-stage approval endpoints.
import { buildQuery, ENDPOINTS, http } from '#lib/api/index.js';
import type {
	ApprovalStep,
	CreateSubmissionPayload,
	DecisionPayload,
	NamedSubmission,
	Page,
	PendingApproval
} from '#lib/types/index.js';

export const submissionService = {
	mySubmissionsEndpoint: `${ENDPOINTS.submissions.root}?scope=mine`,
	filedOvertimeEndpoint: `${ENDPOINTS.submissions.root}?scope=filed&kind=overtime&sort=work_date`,
	pendingApprovalsEndpoint: ENDPOINTS.approvals.pending,
	decidedApprovalsEndpoint: ENDPOINTS.approvals.decided,

	listMine: (limit = 5) =>
		http.get<Page<NamedSubmission>>(buildQuery(ENDPOINTS.submissions.root, { scope: 'mine', limit })),

	listApprovedOvertimeForDate: (date: string, limit = 100) =>
		http.get<Page<NamedSubmission>>(
			buildQuery(ENDPOINTS.submissions.root, {
				scope: 'filed',
				kind: 'overtime',
				status: 'approved',
				from: date,
				to: date,
				limit
			})
		),

	getPendingCount: async () => (await http.get<Page<PendingApproval>>(buildQuery(ENDPOINTS.approvals.pending, { limit: 1 }))).total,

	create: (payload: CreateSubmissionPayload) => http.post<NamedSubmission>(ENDPOINTS.submissions.root, payload),

	getApprovalSteps: (submissionId: number) => http.get<ApprovalStep[]>(ENDPOINTS.submissions.approvals(submissionId)),

	decide: (submissionId: number, payload: DecisionPayload) =>
		http.post<NamedSubmission>(ENDPOINTS.submissions.decision(submissionId), payload),

	cancel: (submissionId: number) => submissionService.decide(submissionId, { status: 'cancelled' }),

	startOvertime: () => http.post<NamedSubmission>(ENDPOINTS.submissions.overtimeStart),

	endOvertime: (submissionId: number) => http.post<NamedSubmission>(ENDPOINTS.submissions.overtimeEnd(submissionId))
};
