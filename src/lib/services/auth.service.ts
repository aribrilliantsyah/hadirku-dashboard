// Authentication & current user account endpoints.
import { ENDPOINTS, http } from '#lib/api/index.js';
import type { ChangePasswordPayload, LoginPayload, LoginResponse, Me } from '#lib/types/index.js';

export const authService = {
	login: (payload: LoginPayload) => http.post<LoginResponse>(ENDPOINTS.auth.login, payload),
	logout: () => http.post<void>(ENDPOINTS.auth.logout),
	getMe: () => http.get<Me>(ENDPOINTS.auth.me),
	changePassword: (payload: ChangePasswordPayload) => http.put<void>(ENDPOINTS.auth.changePassword, payload)
};
