import { getToken, handleUnauthorized, setToken } from '#lib/api/index.js';
import { authService, submissionService, teamService } from '#lib/services/index.js';
import type { Me } from '#lib/types/index.js';

// Global authenticated session & role-based capability flags.
class Session {
	me = $state<Me | null>(null);
	teamSize = $state(0);
	pending = $state(0);
	ready = $state(false);

	get manager() {
		return this.me?.role === 'admin' || this.me?.role === 'hrd';
	}
	get admin() {
		return this.me?.role === 'admin';
	}
	get leads() {
		return this.teamSize > 0;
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
			const [me, teamSize, pending] = await Promise.all([
				authService.getMe(),
				teamService.getCount(),
				submissionService.getPendingCount()
			]);
			this.me = me;
			this.teamSize = teamSize;
			this.pending = pending;
		} catch {
			this.clear();
		} finally {
			this.ready = true;
		}
	}

	async refreshPending() {
		this.pending = await submissionService.getPendingCount();
	}

	async login(username: string, password: string) {
		const res = await authService.login({ username, password });
		setToken(res.access_token);
		this.ready = false;
		await this.load();
	}

	async logout() {
		try {
			await authService.logout();
		} catch {
			// The token is dropped locally either way.
		}
		this.clear();
	}

	clear() {
		setToken(null);
		this.me = null;
		this.teamSize = 0;
		this.pending = 0;
	}
}

export const session = new Session();
handleUnauthorized(() => session.clear());
