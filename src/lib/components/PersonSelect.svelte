<script lang="ts">
	import { get } from '#lib/api.js';
	import { roleLabel } from '#lib/format.js';
	import type { Page } from '#lib/paged.svelte.js';
	import type { UserListItem } from '#lib/types.js';
	import { Search, X } from '@lucide/svelte';

	// Searchable supervisor picker for many accounts: the server searches active
	// accounts 20 at a time and loads more as the list scrolls. `blocked` holds the
	// person and everyone below them, who would make a cycle.
	let {
		value = $bindable(),
		name = $bindable(),
		blocked,
		id
	}: { value: number | null; name: string | null; blocked: Set<number>; id: string } = $props();

	const size = 20;
	let open = $state(false);
	let typed = $state('');
	let q = $state('');
	let items = $state<UserListItem[]>([]);
	let total = $state(0);
	let loading = $state(false);
	let error = $state<string | null>(null);
	let active = $state(-1);
	let seq = 0;
	let timer: number | undefined;

	async function load(reset: boolean) {
		const mine = ++seq;
		loading = true;
		error = null;
		try {
			const params = new URLSearchParams({ active: 'true', sort: 'name', limit: String(size), offset: String(reset ? 0 : items.length) });
			if (q) params.set('q', q);
			const res = await get<Page<UserListItem>>(`/users?${params}`);
			if (mine !== seq) return;
			items = reset ? res.items : [...items, ...res.items];
			total = res.total;
			if (reset) active = -1;
		} catch (e) {
			if (mine === seq) error = e instanceof Error ? e.message : String(e);
		} finally {
			if (mine === seq) loading = false;
		}
	}
	$effect(() => {
		if (open) {
			q;
			load(true);
		}
	});

	let options = $derived(items.filter((u) => !blocked.has(u.id)));
	let more = $derived(items.length < total);

	function choose(u: UserListItem | null) {
		value = u?.id ?? null;
		name = u?.name ?? null;
		open = false;
		typed = '';
		q = '';
	}

	function onKey(e: KeyboardEvent) {
		if (e.key === 'ArrowDown') {
			e.preventDefault();
			open = true;
			active = Math.min(options.length - 1, active + 1);
		} else if (e.key === 'ArrowUp') {
			e.preventDefault();
			active = Math.max(0, active - 1);
		} else if (e.key === 'Enter' && open && options[active]) {
			e.preventDefault();
			choose(options[active]);
		} else if (e.key === 'Escape' && open) {
			e.stopPropagation();
			open = false;
		}
	}

	let listEl = $state<HTMLElement>();
	function onScroll() {
		if (!listEl || loading || !more) return;
		if (listEl.scrollTop + listEl.clientHeight > listEl.scrollHeight - 40) load(false);
	}
	$effect(() => {
		listEl?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
	});
</script>

<div class="combo" onfocusout={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && (open = false)}>
	<div class="control">
		<input
			{id}
			role="combobox"
			aria-expanded={open}
			aria-controls="{id}-list"
			aria-autocomplete="list"
			aria-activedescendant={active >= 0 ? `${id}-opt-${active}` : undefined}
			autocomplete="off"
			placeholder={name ?? 'Tidak ada'}
			class={{ chosen: name && !typed }}
			bind:value={typed}
			onfocus={() => (open = true)}
			oninput={() => {
				open = true;
				clearTimeout(timer);
				timer = window.setTimeout(() => (q = typed.trim()), 300);
			}}
			onkeydown={onKey}
		/>
		{#if value !== null}
			<button type="button" class="icon" aria-label="Hapus atasan" onclick={() => choose(null)}><X size={14} strokeWidth={1.75} /></button>
		{:else}
			<span class="icon" aria-hidden="true"><Search size={14} strokeWidth={1.75} /></span>
		{/if}
	</div>
	{#if open}
		<ul id="{id}-list" role="listbox" bind:this={listEl} onscroll={onScroll}>
			{#each options as u, i (u.id)}
				<!-- Keyboard picks through the combobox input (arrows, Enter); the option takes the pointer. -->
				<!-- svelte-ignore a11y_click_events_have_key_events -->
				<li
					id="{id}-opt-{i}"
					data-index={i}
					role="option"
					aria-selected={u.id === value}
					class={{ active: i === active }}
					onmousedown={(e) => e.preventDefault()}
					onclick={() => choose(u)}
				>
					<strong>{u.name}</strong>
					<span>{roleLabel[u.role]}{u.supervisor_name ? `, di bawah ${u.supervisor_name}` : ''}</span>
				</li>
			{/each}
			{#if error}
				<li class="state error">{error}</li>
			{:else if loading}
				<li class="state">{items.length ? 'Memuat berikutnya…' : 'Mencari…'}</li>
			{:else if !options.length}
				<li class="state">{q ? `Tidak ada akun aktif bernama “${q}”.` : 'Tidak ada akun lain yang bisa dipilih.'}</li>
			{/if}
		</ul>
	{/if}
</div>

<style>
	.combo {
		position: relative;
	}

	.control {
		position: relative;
		display: flex;
		align-items: center;
	}

	input {
		padding-right: 34px;
	}

	input.chosen::placeholder {
		color: var(--ink);
		opacity: 1;
	}

	.icon {
		position: absolute;
		right: 6px;
		display: grid;
		place-items: center;
		width: 26px;
		height: 26px;
		border: 0;
		border-radius: var(--r-sm);
		background: none;
		color: var(--muted);
	}

	button.icon {
		cursor: pointer;
	}

	button.icon:hover {
		background: var(--mist);
		color: var(--ink);
	}

	ul {
		position: absolute;
		z-index: 5;
		top: calc(100% + 4px);
		left: 0;
		right: 0;
		max-height: 240px;
		overflow-y: auto;
		margin: 0;
		padding: 4px;
		list-style: none;
		background: var(--white);
		border: 1px solid var(--line);
		border-radius: var(--r);
		box-shadow: 0 8px 24px rgba(14, 22, 39, 0.12);
	}

	li[role='option'] {
		display: grid;
		padding: 6px 10px;
		border-radius: var(--r-sm);
		cursor: pointer;
	}

	li[role='option'] strong {
		font-size: 13px;
	}

	li[role='option'] span {
		font-size: 12px;
		font-weight: 400;
		color: var(--muted);
	}

	li.active,
	li[role='option']:hover {
		background: var(--mist);
	}

	li[aria-selected='true'] {
		background: var(--blue-soft);
	}

	.state {
		padding: 8px 10px;
		font-size: 12px;
		font-weight: 400;
		color: var(--muted);
	}

	.state.error {
		color: var(--error);
	}
</style>
