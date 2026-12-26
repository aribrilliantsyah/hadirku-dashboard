<script lang="ts">
	import type { Snippet } from 'svelte';
	import { X } from '#lib/components/ui/icons.js';

	// Native <dialog>: focus is trapped and Escape closes it.
	let {
		open = $bindable(false),
		title,
		width = 520,
		children
	}: { open: boolean; title: string; width?: number; children: Snippet } = $props();
	const titleId = $props.id();
	let dialog: HTMLDialogElement;

	$effect(() => {
		if (open && !dialog.open) dialog.showModal();
		if (!open && dialog.open) dialog.close();
	});
</script>

<dialog bind:this={dialog} style:--w="{width}px" onclose={() => (open = false)} aria-labelledby={titleId}>
	<header>
		<h2 id={titleId}>{title}</h2>
		<button class="close" type="button" aria-label="Tutup" onclick={() => (open = false)}>
			<X size={18} strokeWidth={1.75} />
		</button>
	</header>
	{#if open}{@render children()}{/if}
</dialog>

<style>
	dialog {
		width: min(var(--w, 520px), calc(100vw - 32px));
		max-height: calc(100vh - 48px);
		padding: 24px;
		border: 1px solid var(--line);
		border-radius: var(--radius);
		color: var(--ink);
		box-shadow: 0 24px 48px rgb(14 22 39 / 0.18);
	}

	dialog::backdrop {
		background: rgb(14 22 39 / 0.4);
	}

	header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 12px;
		margin-bottom: 16px;
	}

	h2 {
		font-size: 18px;
		font-weight: 800;
		line-height: 1.3;
	}

	.close {
		display: grid;
		place-items: center;
		width: 32px;
		height: 32px;
		border: 0;
		border-radius: var(--radius);
		background: none;
		color: var(--muted);
		cursor: pointer;
	}

	.close:hover {
		background: var(--mist);
		color: var(--ink);
	}
</style>
