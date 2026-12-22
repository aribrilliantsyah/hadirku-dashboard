import { untrack } from 'svelte';
import { replaceState } from '$app/navigation';
import { page } from '$app/state';
import { get } from './api';

export interface Page<T> {
	items: T[];
	total: number;
}

export const pageSizes = [10, 20, 50, 100] as const;

type Params = Record<string, string>;

// One server-paged list: search, filters, sort and page live in the URL so a
// view can be shared, reloaded and survives Back. Typing is debounced; a newer
// query replaces an older one that is still loading.
export class PagedList<T, Extra = object> {
	items = $state<T[]>([]);
	total = $state(0);
	extra = $state<Extra | undefined>(undefined);
	loading = $state(true);
	loaded = $state(false);
	error = $state<string | null>(null);

	q = $state('');
	page = $state(1);
	size = $state(20);
	filters = $state<Params>({});

	#path: () => string;
	#defaults: Params;
	#prefix: string;
	#timer: number | undefined;
	#seq = 0;

	// prefix keeps two lists on one page apart in the URL (for example "d" for decided).
	constructor(path: string | (() => string), defaults: Params = {}, prefix = '') {
		this.#path = typeof path === 'string' ? () => path : path;
		this.#defaults = defaults;
		this.#prefix = prefix;
		const url = page.url.searchParams;
		const key = (k: string) => prefix + k;
		this.q = url.get(key('q')) ?? '';
		this.page = Math.max(1, Number(url.get(key('page'))) || 1);
		const size = Number(url.get(key('size')));
		this.size = (pageSizes as readonly number[]).includes(size) ? size : 20;
		const filters: Params = { ...defaults };
		for (const k of Object.keys(defaults)) {
			const v = url.get(key(k));
			if (v !== null) filters[k] = v;
		}
		this.filters = filters;
	}

	get pages() {
		return Math.max(1, Math.ceil(this.total / this.size));
	}
	get from() {
		return this.total ? (this.page - 1) * this.size + 1 : 0;
	}
	get to() {
		return Math.min(this.total, this.page * this.size);
	}
	// Anything the person narrowed: search or a filter away from its default.
	get narrowed() {
		return this.q.trim() !== '' || Object.entries(this.filters).some(([k, v]) => v !== this.#defaults[k]);
	}

	// Call once from a component; reloads whenever query, filters or page change.
	track() {
		$effect(() => {
			const query = this.#query();
			untrack(() => this.#syncUrl());
			untrack(() => this.#load(query));
		});
	}

	#query() {
		const params = new URLSearchParams();
		const q = this.q.trim();
		if (q) params.set('q', q);
		for (const [k, v] of Object.entries(this.filters)) if (v) params.set(k, v);
		params.set('limit', String(this.size));
		params.set('offset', String((this.page - 1) * this.size));
		const path = this.#path();
		return path + (path.includes('?') ? '&' : '?') + params;
	}

	#syncUrl() {
		const url = new URL(page.url.href);
		const set = (k: string, v: string, fallback: string) => {
			if (v && v !== fallback) url.searchParams.set(this.#prefix + k, v);
			else url.searchParams.delete(this.#prefix + k);
		};
		set('q', this.q.trim(), '');
		set('page', String(this.page), '1');
		set('size', String(this.size), '20');
		for (const [k, v] of Object.entries(this.filters)) set(k, v, this.#defaults[k] ?? '');
		if (url.search !== page.url.search) replaceState(url, page.state);
	}

	async #load(path: string) {
		const seq = ++this.#seq;
		this.loading = true;
		this.error = null;
		try {
			const res = await get<Page<T> & Extra>(path);
			if (seq !== this.#seq) return;
			// A page past the end after deletes or a narrower filter moves to the last page.
			const last = Math.max(1, Math.ceil(res.total / this.size));
			if (this.page > last) {
				this.page = last;
				return;
			}
			const { items, total, ...extra } = res;
			this.items = items;
			this.total = total;
			this.extra = extra as Extra;
			this.loaded = true;
		} catch (e) {
			if (seq === this.#seq) this.error = e instanceof Error ? e.message : String(e);
		} finally {
			if (seq === this.#seq) this.loading = false;
		}
	}

	reload() {
		return this.#load(this.#query());
	}

	search(value: string) {
		clearTimeout(this.#timer);
		this.#timer = window.setTimeout(() => {
			this.q = value;
			this.page = 1;
		}, 300);
	}

	setFilter(key: string, value: string) {
		this.filters = { ...this.filters, [key]: value };
		this.page = 1;
	}

	setSize(size: number) {
		this.size = size;
		this.page = 1;
	}

	reset() {
		clearTimeout(this.#timer);
		this.q = '';
		this.filters = { ...this.#defaults };
		this.page = 1;
	}
}
