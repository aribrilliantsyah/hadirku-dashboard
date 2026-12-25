<script lang="ts">
	import type { PagedList } from '#lib/state/paged.svelte.js';
	import { Search, X } from '#lib/components/ui/icons.js';
	import { untrack } from 'svelte';

	// Server search for a paged list. The field shows what the person typed at once;
	// the list reloads 300 ms after they stop.
	let {
		list,
		label,
		placeholder,
		compact = false
	}: { list: PagedList<unknown, unknown>; label: string; placeholder: string; compact?: boolean } = $props();
	let value = $state(untrack(() => list.q));
	$effect(() => {
		// A reset from outside (the "Hapus filter" button) empties the field too.
		if (list.q === '' && !list.narrowed) value = '';
	});
</script>

<label class={['search', { compact }]}>
	<span class="sr-only">{label}</span>
	<Search size={15} strokeWidth={1.75} aria-hidden="true" />
	<input
		type="search"
		bind:value
		{placeholder}
		oninput={() => list.search(value)}
		onkeydown={(e) => e.key === 'Escape' && value && ((value = ''), list.search(''))}
	/>
	{#if value}
		<button type="button" class="clear" aria-label="Hapus pencarian" onclick={() => ((value = ''), list.search(''))}>
			<X size={14} strokeWidth={1.75} />
		</button>
	{/if}
</label>

<style>
	.search {
		position: relative;
		display: flex;
		align-items: center;
		min-width: 0;
		flex: 1 1 240px;
		max-width: 320px;
		color: var(--muted);
	}

	/* Fixed preferred width (no percentage in width) avoids flex-wrap collisions in page headers */
	.search.compact {
		flex: 0 1 280px;
		width: 280px;
		max-width: 100%;
	}

	.search :global(svg:first-of-type) {
		position: absolute;
		left: 12px;
		pointer-events: none;
	}

	input {
		min-height: 36px;
		padding: 6px 34px 6px 36px;
		border: 1px solid var(--line);
		border-radius: var(--radius);
		font-size: 13px;
		font-weight: 400;
	}

	.search.compact input {
		min-height: 40px;
		padding: 8px 34px 8px 36px;
		font-size: 13px;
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
		border-radius: var(--radius);
		background: none;
		color: var(--muted);
		cursor: pointer;
	}

	.clear:hover {
		background: var(--mist);
		color: var(--ink);
	}

	@media (max-width: 640px) {
		.search.compact {
			flex: 1 1 100%;
			width: 100%;
		}
	}
</style>
