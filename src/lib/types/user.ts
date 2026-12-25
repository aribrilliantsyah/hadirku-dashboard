// User, profile, team, and org hierarchy contracts.
import type { DayState, Role } from './common.js';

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

export interface SaveUserBasePayload {
	name: string;
	email: string;
	role: Role;
	can_wfh: boolean;
	device_required: boolean;
	user_code: string;
	phone: string;
	address: string;
	description: string;
	started_work_at: string;
	profile_picture: string;
	/** 0 removes supervisor on the API. */
	supervisor_id: number;
}

export interface CreateUserPayload extends SaveUserBasePayload {
	username: string;
	password: string;
}

export interface UpdateUserPayload extends SaveUserBasePayload {
	active: boolean;
}

export interface ResetPasswordPayload {
	new_password: string;
}
