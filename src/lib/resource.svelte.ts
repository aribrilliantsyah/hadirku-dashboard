// Loads data for a page and keeps loading/error state next to it.
export class Resource<T> {
	data = $state<T | undefined>(undefined);
	error = $state<string | null>(null);
	loading = $state(true);
	#fetch: () => Promise<T>;

	constructor(fetch: () => Promise<T>) {
		this.#fetch = fetch;
		this.reload();
	}

	async reload() {
		this.loading = true;
		this.error = null;
		try {
			this.data = await this.#fetch();
		} catch (e) {
			this.error = e instanceof Error ? e.message : String(e);
		} finally {
			this.loading = false;
		}
	}
}

// Runs an action, exposing busy and error state for the button that triggers it.
export class Action {
	busy = $state(false);
	error = $state<string | null>(null);
	done = $state<string | null>(null);

	async run(fn: () => Promise<unknown>, success?: string): Promise<boolean> {
		this.busy = true;
		this.error = null;
		this.done = null;
		try {
			await fn();
			this.done = success ?? null;
			return true;
		} catch (e) {
			this.error = e instanceof Error ? e.message : String(e);
			return false;
		} finally {
			this.busy = false;
		}
	}
}
