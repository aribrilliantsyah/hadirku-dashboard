<script lang="ts">
	import type { Snippet } from 'svelte';
	import { X } from '@lucide/svelte';

	// Native <dialog>: focus is trapped and Escape closes it.
	let { open = $bindable(false), title, children }: { open: boolean; title: string; children: Snippet } = $props();
	let dialog: HTMLDialogElement;

	$effect(() => {
		if (open && !dialog.open) dialog.showModal();
		if (!open && dialog.open) dialog.close();
	});
</script>

<dialog bind:this={dialog} onclose={() => (open = false)} aria-labelledby="dialog-title">
	<header>
		<h2 id="dialog-title">{title}</h2>
		<button class="close" type="button" aria-label="Tutup" onclick={() => (open = false)}><X size={18} /></button>
	</header>
	{#if open}{@render children()}{/if}
</dialog>

<style>
	dialog {
		width: min(520px, calc(100vw - 32px));
		max-height: calc(100vh - 48px);
		padding: 20px;
		border: 0;
		border-radius: var(--r-lg);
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
		margin-bottom: 14px;
	}

	h2 {
		font-size: 17px;
		font-weight: 800;
	}

	.close {
		display: grid;
		place-items: center;
		width: 32px;
		height: 32px;
		border: 0;
		border-radius: var(--r-sm);
		background: none;
		color: var(--muted);
		cursor: pointer;
	}

	.close:hover {
		background: var(--mist);
		color: var(--ink);
	}
</style>
