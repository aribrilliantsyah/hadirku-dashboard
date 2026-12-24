<script lang="ts">
	import { get } from '#lib/api.js';
	import type { Page } from '#lib/paged.svelte.js';
	import type { TeamMember } from '#lib/types.js';
	import Avatar from '#lib/components/Avatar.svelte';
	import { Check, Search, X } from '@lucide/svelte';

	// Picks direct reports for overtime. Search runs on the server; the list loads
	// 20 at a time and adds the next 20 when it scrolls near the end. Picks are
	// kept by id, so they survive a new search.
	let { picked = $bindable() }: { picked: Map<number, string> } = $props();

	const size = 20;
	let q = $state('');
	let typed = $state('');
	let items = $state<TeamMember[]>([]);
	let total = $state(0);
	let loading = $state(false);
	let error = $state<string | null>(null);
	let seq = 0;
	let timer: number | undefined;

	async function load(reset: boolean) {
		const mine = ++seq;
		loading = true;
		error = null;
		const offset = reset ? 0 : items.length;
		try {
			const params = new URLSearchParams({ limit: String(size), offset: String(offset), sort: 'name' });
			if (q) params.set('q', q);
			const res = await get<Page<TeamMember>>(`/team?${params}`);
			if (mine !== seq) return;
			items = reset ? res.items : [...items, ...res.items];
			total = res.total;
			if (reset && listEl) listEl.scrollTop = 0;
		} catch (e) {
			if (mine === seq) error = e instanceof Error ? e.message : String(e);
		} finally {
			if (mine === seq) loading = false;
		}
	}

	$effect(() => {
		q;
		load(true);
	});

	function onInput() {
		clearTimeout(timer);
		timer = window.setTimeout(() => (q = typed.trim()), 300);
	}

	let more = $derived(items.length < total);
	let listEl = $state<HTMLElement>();
	let sentinel = $state<HTMLElement>();
	$effect(() => {
		if (!sentinel) return;
		const io = new IntersectionObserver((entries) => {
			if (entries[0].isIntersecting && more && !loading) load(false);
		});
		io.observe(sentinel);
		return () => io.disconnect();
	});

	function toggle(id: number, name: string) {
		const next = new Map(picked);
		if (next.has(id)) next.delete(id);
		else next.set(id, name);
		picked = next;
	}

	// Picks every member that matches the search, loading the remaining pages first.
	let pickingAll = $state(false);
	async function pickAll() {
		pickingAll = true;
		try {
			while (items.length < total) await load(false);
			const next = new Map(picked);
			for (const m of items) next.set(m.id, m.name);
			picked = next;
		} finally {
			pickingAll = false;
		}
	}
	let allPicked = $derived(items.length > 0 && items.length === total && items.every((m) => picked.has(m.id)));
</script>

<div class="picker">
	<div class="head">
		<span class="label" id="member-label">Untuk anggota tim</span>
		{#if picked.size}
			<button class="link small-link" type="button" onclick={() => (picked = new Map())}>Kosongkan ({picked.size})</button>
		{/if}
	</div>

	{#if picked.size}
		<ul class="chips" aria-label="Anggota terpilih">
			{#each [...picked] as [id, name] (id)}
				<li>
					{name}
					<button type="button" aria-label="Hapus {name}" onclick={() => toggle(id, name)}><X size={12} strokeWidth={2} /></button>
				</li>
			{/each}
		</ul>
	{/if}

	<label class="search">
		<span class="sr-only">Cari anggota tim</span>
		<Search size={16} strokeWidth={1.75} aria-hidden="true" />
		<input type="search" bind:value={typed} oninput={onInput} placeholder="Cari nama atau username" />
	</label>

	<div class="bar">
		<span class="muted small" aria-live="polite">
			{#if q}{total.toLocaleString('id-ID')} cocok dengan “{q}”{:else}{total.toLocaleString('id-ID')} anggota tim{/if}
		</span>
		{#if total > 0 && !allPicked}
			<button class="link small-link" type="button" disabled={pickingAll} onclick={pickAll}>
				{pickingAll ? 'Memilih…' : q ? `Pilih semua ${total} hasil` : `Pilih semua ${total}`}
			</button>
		{/if}
	</div>

	<div class="list" role="group" aria-labelledby="member-label" bind:this={listEl}>
		{#each items as m (m.id)}
			{const isPicked = $derived(picked.has(m.id))}
			<label class={["member", { picked: isPicked }]}>
				<input class="sr-only" type="checkbox" checked={isPicked} onchange={() => toggle(m.id, m.name)} />
				<span class={["check-box", { on: isPicked }]} aria-hidden="true">
					{#if isPicked}<Check size={12} strokeWidth={2.5} />{/if}
				</span>
				<Avatar name={m.name} size={28} />
				<span class="who">
					<strong>{m.name}</strong>
					<span>{m.username}{m.absence ? `, ${m.absence} hari ini` : ''}</span>
				</span>
			</label>
		{/each}
		{#if error}
			<div class="notice error" role="alert">
				{error}
				<button class="btn sm" type="button" onclick={() => load(items.length === 0)}>Coba lagi</button>
			</div>
		{:else if loading}
			<p class="muted small state">{items.length ? 'Memuat anggota berikutnya…' : 'Memuat anggota tim…'}</p>
		{:else if !items.length}
			<p class="muted small state">{q ? `Tidak ada anggota bernama “${q}”.` : 'Belum ada anggota tim langsung.'}</p>
		{/if}
		{#if more && !error}<div bind:this={sentinel} class="sentinel" aria-hidden="true"></div>{/if}
	</div>
</div>

<style>
	.picker {
		display: grid;
		gap: 8px;
	}

	.head,
	.bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}

	.label {
		font-size: 12px;
		font-weight: 700;
		color: var(--label);
	}

	.small-link {
		font-size: 12px;
	}

	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		margin: 0;
		padding: 0;
		list-style: none;
		max-height: 96px;
		overflow-y: auto;
	}

	.chips li {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		padding: 3px 6px 3px 10px;
		border-radius: var(--r-sm);
		background: var(--blue-soft);
		color: var(--blue-ink);
		font-size: 12px;
		font-weight: 700;
	}

	.chips button {
		display: grid;
		place-items: center;
		width: 18px;
		height: 18px;
		border: 0;
		border-radius: 4px;
		background: none;
		color: inherit;
		cursor: pointer;
	}

	.chips button:hover {
		background: rgba(18, 63, 176, 0.12);
	}

	.search {
		position: relative;
		display: flex;
		align-items: center;
		color: var(--muted);
	}

	.search :global(svg) {
		position: absolute;
		left: 10px;
		pointer-events: none;
	}

	.search input {
		min-height: 36px;
		padding: 6px 10px 6px 34px;
		border-width: 1px;
		border-radius: var(--r-md);
		font-size: 13px;
		font-weight: 400;
	}

	.list {
		display: grid;
		max-height: 264px;
		overflow-y: auto;
		border: 1px solid var(--line);
		border-radius: var(--r-md);
		background: var(--white);
		overscroll-behavior: contain;
	}

	.member {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 8px 10px;
		border-bottom: 1px solid var(--line);
		cursor: pointer;
	}

	.member:last-of-type {
		border-bottom: 0;
	}

	.member:hover {
		background: var(--mist);
	}

	.member.picked {
		background: #f5f8ff;
	}

	.check-box {
		flex: none;
		display: grid;
		place-items: center;
		width: 18px;
		height: 18px;
		border: 1.5px solid var(--line);
		border-radius: 5px;
		background: var(--white);
		color: var(--white);
	}

	.check-box.on {
		background: var(--blue);
		border-color: var(--blue);
	}

	.member:focus-within .check-box {
		outline: 2px solid var(--blue);
		outline-offset: 2px;
	}

	.who {
		display: grid;
		min-width: 0;
	}

	.who strong {
		font-size: 13px;
	}

	.who span {
		font-size: 12px;
		color: var(--muted);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.state {
		padding: 10px 8px;
		text-align: center;
	}

	.notice {
		align-items: center;
		justify-content: space-between;
	}

	.sentinel {
		height: 1px;
	}
</style>
