// Submissions (absence & overtime) and multi-stage approval contracts.
import type { Kind, Status } from './common.js';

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

export interface CreateSubmissionPayload {
	kind: Kind;
	/** Set when a supervisor files overtime for a direct report. */
	user_id?: number;
	work_date: string;
	reason: string;
	attachment?: string;
	absence_type_id?: number;
}

export interface DecisionPayload {
	status: 'approved' | 'rejected' | 'cancelled';
}
