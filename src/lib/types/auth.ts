// Auth request & response DTOs.

export interface LoginPayload {
	username: string;
	password: string;
}

export interface LoginResponse {
	access_token: string;
}

export interface ChangePasswordPayload {
	current_password: string;
	new_password: string;
}
