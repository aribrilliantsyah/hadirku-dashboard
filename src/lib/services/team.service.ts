// Direct-report team endpoints (for supervisors).
import { buildQuery, ENDPOINTS, http } from '#lib/api/index.js';
import type { Page, TeamMember } from '#lib/types/index.js';

export const teamService = {
	endpoint: ENDPOINTS.team.root,
	list: (params: { q?: string; limit?: number; offset?: number; sort?: string } = {}) =>
		http.get<Page<TeamMember>>(buildQuery(ENDPOINTS.team.root, params)),
	getCount: async () => (await teamService.list({ limit: 1 })).total
};
