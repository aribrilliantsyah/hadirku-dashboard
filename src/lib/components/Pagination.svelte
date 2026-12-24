<script lang="ts">
	import { pageSizes, type PagedList } from '#lib/paged.svelte.js';
	import { ChevronLeft, ChevronRight, ChevronDown } from '@lucide/svelte';

	// Range, page numbers and page size under a server-paged table.
	let { list, noun }: { list: PagedList<unknown, unknown>; noun: string } = $props();

	// First, last, and two pages around the current one; gaps become an ellipsis.
	let numbers = $derived.by(() => {
		const out: (number | null)[] = [];
		for (let n = 1; n <= list.pages; n++) {
			if (n === 1 || n === list.pages || Math.abs(n - list.page) <= 1) out.push(n);
			else if (out.at(-1) !== null) out.push(null);
		}
		return out;
	});
</script>

{#if list.total > 0}
	<nav class="pager" aria-label="Halaman {noun}">
		<p class="range" aria-live="polite">
			{list.from.toLocaleString('id-ID')} sampai {list.to.toLocaleString('id-ID')} dari {list.total.toLocaleString('id-ID')} {noun}
		</p>
		<div class="pages">
			<button type="button" class="step" disabled={list.page <= 1} onclick={() => list.page--} aria-label="Halaman sebelumnya">
				<ChevronLeft size={16} strokeWidth={1.75} />
			</button>
			{#each numbers as n, i (n ?? `gap-${i}`)}
				{#if n === null}
					<span class="gap" aria-hidden="true">…</span>
				{:else}
					<button type="button" aria-current={n === list.page ? 'page' : undefined} onclick={() => (list.page = n)} aria-label="Halaman {n}">{n}</button>
				{/if}
			{/each}
			<button type="button" class="step" disabled={list.page >= list.pages} onclick={() => list.page++} aria-label="Halaman berikutnya">
				<ChevronRight size={16} strokeWidth={1.75} />
			</button>
		</div>
		<label class="size">
			<span>Per halaman</span>
			<span class="select-wrap">
				<select value={list.size} onchange={(e) => list.setSize(Number(e.currentTarget.value))}>
					{#each pageSizes as s (s)}<option value={s}>{s}</option>{/each}
				</select>
				<ChevronDown size={14} strokeWidth={1.75} aria-hidden="true" />
			</span>
		</label>
	</nav>
{/if}

<style>
	.pager {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		flex-wrap: wrap;
		padding: 10px 14px;
		border-top: 1px solid var(--line);
		background: var(--white);
		font-size: 13px;
	}

	.range {
		color: var(--muted);
		font-variant-numeric: tabular-nums;
	}

	.pages {
		display: flex;
		align-items: center;
		gap: 4px;
	}

	.pages button {
		min-width: 32px;
		height: 32px;
		padding: 0 8px;
		border: 1px solid transparent;
		border-radius: var(--r-md);
		background: none;
		font: inherit;
		font-size: 13px;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		color: var(--ink);
		cursor: pointer;
	}

	.pages button:hover:not(:disabled) {
		border-color: var(--line);
	}

	.pages button[aria-current='page'] {
		background: var(--blue);
		color: var(--white);
	}

	.pages .step {
		display: grid;
		place-items: center;
		border-color: var(--line);
		color: var(--label);
	}

	.pages button:disabled {
		color: #a9b2c1;
		cursor: not-allowed;
	}

	.gap {
		padding: 0 4px;
		color: var(--muted);
	}

	.size {
		display: flex;
		align-items: center;
		gap: 8px;
		color: var(--muted);
		white-space: nowrap;
	}

	.select-wrap {
		position: relative;
		display: inline-flex;
		align-items: center;
		color: var(--label);
	}

	.select-wrap select {
		appearance: none;
		width: auto;
		min-width: 57px;
		min-height: 32px;
		padding: 0 26px 0 10px;
		border: 1px solid var(--line);
		border-radius: var(--r-md);
		font-size: 13px;
		font-weight: 700;
		color: var(--ink);
		cursor: pointer;
	}

	.select-wrap :global(svg) {
		position: absolute;
		right: 8px;
		pointer-events: none;
	}

	@media (max-width: 720px) {
		.pager {
			justify-content: center;
		}

		.range {
			width: 100%;
			text-align: center;
		}
	}
</style>
