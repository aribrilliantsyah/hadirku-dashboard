<script lang="ts">
	import type { PagedList } from '#lib/paged.svelte.js';
	import { Search, X } from '@lucide/svelte';
	import { untrack } from 'svelte';

	// Server search for a paged list. The field shows what the person typed at once;
	// the list reloads 300 ms after they stop.
	let { list, label, placeholder }: { list: PagedList<unknown, unknown>; label: string; placeholder: string } = $props();
	let value = $state(untrack(() => list.q));
	$effect(() => {
		// A reset from outside (the "Hapus filter" button) empties the field too.
		if (list.q === '' && !list.narrowed) value = '';
	});
</script>

<label class="search">
	<span class="sr-only">{label}</span>
	<Search size={16} aria-hidden="true" />
	<input type="search" bind:value {placeholder} oninput={() => list.search(value)} onkeydown={(e) => e.key === 'Escape' && value && ((value = ''), list.search(''))} />
	{#if value}
		<button type="button" class="clear" aria-label="Hapus pencarian" onclick={() => ((value = ''), list.search(''))}><X size={14} /></button>
	{/if}
</label>

<style>
	.search {
		position: relative;
		display: flex;
		align-items: center;
		min-width: 0;
		flex: 1 1 240px;
		max-width: 340px;
		color: var(--muted);
	}

	.search :global(svg:first-of-type) {
		position: absolute;
		left: 12px;
		pointer-events: none;
	}

	input {
		padding-left: 36px;
		padding-right: 34px;
	}

	input::-webkit-search-cancel-button {
		display: none;
	}

	.clear {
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
		cursor: pointer;
	}

	.clear:hover {
		background: var(--mist);
		color: var(--ink);
	}
</style>
