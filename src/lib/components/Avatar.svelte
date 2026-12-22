<script lang="ts">
	import { initials } from '#lib/format.js';

	let { name, dark = false, size = 30 }: { name: string; dark?: boolean; size?: number } = $props();
</script>

<span class={["avatar", { dark }]} style:--size="{size}px" aria-hidden="true">{initials(name)}</span>

<style>
	.avatar {
		flex: none;
		display: inline-grid;
		place-items: center;
		width: var(--size);
		height: var(--size);
		border-radius: 50%;
		background: var(--blue-soft);
		color: var(--blue-ink);
		font-size: calc(var(--size) * 0.38);
		font-weight: 800;
	}

	.dark {
		background: var(--ink);
		color: var(--white);
	}
</style>
