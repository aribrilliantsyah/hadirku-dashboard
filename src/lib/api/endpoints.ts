// Single source of truth for all Hadirku API v2 endpoint paths.
// Backend devs: update paths here when routes change on the server.

export const ENDPOINTS = {
	auth: {
		login: '/auth/login',
		logout: '/auth/logout',
		me: '/me',
		changePassword: '/me/password'
	},
	attendance: {
		today: '/attendance/today',
		checkIn: '/attendance/check-in',
		checkOut: '/attendance/check-out',
		monitor: '/attendance/monitor',
		recap: '/recap',
		leaveBalance: '/leave-balance',
		leaveBalances: '/leave-balances'
	},
	submissions: {
		root: '/submissions',
		approvals: (id: number) => `/submissions/${id}/approvals`,
		decision: (id: number) => `/submissions/${id}/decision`,
		overtimeStart: '/overtime/start',
		overtimeEnd: (id: number) => `/overtime/${id}/end`
	},
	approvals: {
		pending: '/approvals',
		decided: '/approvals/decided'
	},
	team: {
		root: '/team'
	},
	users: {
		root: '/users',
		hierarchy: '/users/hierarchy',
		byId: (id: number) => `/users/${id}`,
		device: (id: number) => `/users/${id}/device`,
		password: (id: number) => `/users/${id}/password`
	},
	office: {
		root: '/office',
		absenceTypes: '/absence-types',
		absenceTypeById: (id: number) => `/absence-types/${id}`,
		holidays: '/holidays',
		holidayByDate: (date: string) => `/holidays/${date}`
	},
	reports: {
		root: '/reports',
		byId: (id: number) => `/reports/${id}`,
		export: (id: number) => `/reports/${id}/export`
	},
	files: {
		uploads: '/uploads',
		uploadById: (id: string) => `/uploads/${id}`
	}
} as const;
