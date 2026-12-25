// User administration, org hierarchy, device binding, and password reset endpoints.
import { buildQuery, ENDPOINTS, http } from '#lib/api/index.js';
import type {
	CreateUserPayload,
	HierarchyNode,
	Page,
	Profile,
	ResetPasswordPayload,
	UpdateUserPayload,
	UserListItem
} from '#lib/types/index.js';

export const userService = {
	endpoint: ENDPOINTS.users.root,
	list: (params: { active?: string; role?: string; supervisor_id?: string | number; q?: string; sort?: string; limit?: number; offset?: number } = {}) =>
		http.get<Page<UserListItem>>(buildQuery(ENDPOINTS.users.root, params)),
	getHierarchy: () => http.get<HierarchyNode[]>(ENDPOINTS.users.hierarchy),
	getById: (id: number) => http.get<Profile>(ENDPOINTS.users.byId(id)),
	create: (payload: CreateUserPayload) => http.post<UserListItem>(ENDPOINTS.users.root, payload),
	update: (id: number, payload: UpdateUserPayload) => http.put<UserListItem>(ENDPOINTS.users.byId(id), payload),
	resetDevice: (id: number) => http.delete<void>(ENDPOINTS.users.device(id)),
	resetPassword: (id: number, payload: ResetPasswordPayload) => http.put<void>(ENDPOINTS.users.password(id), payload)
};
