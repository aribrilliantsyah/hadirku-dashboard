import { api, get, handleUnauthorized, setToken, getToken } from './api';
import type { Me, TeamMember, PendingApproval } from './types';

// One session for the whole app. Menu groups follow what the API allows:
// everyone has "Saya"; "Tim" needs direct reports; approvals appear for anyone
// who has a pending step; "Kelola" is admin or HRD; "Sistem" is admin only.
class Session {
	me = $state<Me | null>(null);
	team = $state<TeamMember[]>([]);
	pending = $state(0);
	ready = $state(false);

	get manager() {
		return this.me?.role === 'admin' || this.me?.role === 'hrd';
	}
	get admin() {
		return this.me?.role === 'admin';
	}
	get leads() {
		return this.team.length > 0;
	}
	// HRD or admin without a supervisor decides the HRD stage.
	get topManager() {
		return this.manager && this.me?.supervisor_id == null;
	}
	get approves() {
		return this.leads || this.topManager || this.pending > 0;
	}

	async load() {
		if (!getToken()) {
			this.ready = true;
			return;
		}
		try {
			const [me, team, pending] = await Promise.all([
				get<Me>('/me'),
				get<TeamMember[]>('/team'),
				get<PendingApproval[]>('/approvals')
			]);
			this.me = me;
			this.team = team;
			this.pending = pending.length;
		} catch {
			this.clear();
		} finally {
			this.ready = true;
		}
	}

	async refreshPending() {
		this.pending = (await get<PendingApproval[]>('/approvals')).length;
	}

	async login(username: string, password: string) {
		const res = await api<{ access_token: string }>('POST', '/auth/login', { username, password });
		setToken(res.access_token);
		this.ready = false;
		await this.load();
	}

	async logout() {
		try {
			await api('POST', '/auth/logout');
		} catch {
			// The token is dropped locally either way.
		}
		this.clear();
	}

	clear() {
		setToken(null);
		this.me = null;
		this.team = [];
		this.pending = 0;
	}
}

export const session = new Session();
handleUnauthorized(() => session.clear());
