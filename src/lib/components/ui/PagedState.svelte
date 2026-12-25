<script lang="ts">
	import type { PagedList } from '#lib/state/paged.svelte.js';
	import type { Snippet } from 'svelte';

	// States around a server-paged table: first load, failed load, nothing yet,
	// nothing for this search, and a dimmed table while the next page loads.
	let {
		list,
		what,
		empty,
		children
	}: { list: PagedList<unknown, unknown>; what: string; empty: Snippet; children: Snippet } = $props();
</script>

{#if list.error}
	<div class="notice error" role="alert">
		<div>
			<strong>Gagal memuat {what}.</strong>
			{list.error}
		</div>
		<button class="btn sm" type="button" onclick={() => list.reload()}>Coba lagi</button>
	</div>
{:else if !list.loaded}
	<p class="first" aria-live="polite">Memuat {what}…</p>
{:else if list.total === 0 && list.narrowed}
	<div class="empty">
		<strong>Tidak ada {what} yang cocok.</strong>
		Ubah kata kunci atau filter.
		<button class="btn sm" type="button" onclick={() => list.reset()}>Hapus filter</button>
	</div>
{:else if list.total === 0}
	{@render empty()}
{:else}
	<div class="body" aria-busy={list.loading}>
		{@render children()}
	</div>
{/if}

<style>
	.first {
		padding: 28px 16px;
		color: var(--muted);
		font-size: 13px;
		text-align: center;
	}

	.notice {
		margin: 12px;
	}

	.notice .btn {
		margin-left: auto;
		flex: none;
	}

	.empty .btn {
		margin-top: 10px;
	}

	.body[aria-busy='true'] {
		opacity: 0.6;
		transition: opacity 0.15s;
	}
</style>
