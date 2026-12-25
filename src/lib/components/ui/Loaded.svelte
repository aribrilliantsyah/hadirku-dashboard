<script lang="ts">
	import type { Resource } from '#lib/state/resource.svelte.js';
	import type { Snippet } from 'svelte';

	// Loading and error states shared by every page that reads from the API.
	let { resource, what, children }: { resource: Resource<unknown>; what: string; children: Snippet } = $props();
</script>

{#if resource.error}
	<div class="notice error" role="alert">
		<div>
			<strong>Gagal memuat {what}.</strong>
			{resource.error}
		</div>
		<button class="btn sm" type="button" onclick={() => resource.reload()}>Coba lagi</button>
	</div>
{:else if resource.loading && resource.data === undefined}
	<p class="loading" aria-live="polite">Memuat {what}…</p>
{:else}
	{@render children()}
{/if}

<style>
	.loading {
		padding: 24px 0;
		color: var(--muted);
		font-size: 13px;
	}

	.notice .btn {
		margin-left: auto;
		flex: none;
	}
</style>
