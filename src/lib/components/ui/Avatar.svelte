<script lang="ts">
	import { initials } from '#lib/utils/format.js';

	let {
		name,
		dark = false,
		accent = false,
		size = 28
	}: { name: string; dark?: boolean; accent?: boolean; size?: number } = $props();
</script>

<span class={['avatar', { dark, accent }]} style:--size="{size}px" aria-hidden="true">{initials(name)}</span>

<style>
	.avatar {
		flex: none;
		display: inline-grid;
		place-items: center;
		width: var(--size);
		height: var(--size);
		border-radius: var(--radius-full);
		background: var(--blue-soft);
		color: var(--blue-ink);
		font-size: calc(var(--size) * 0.39);
		font-weight: 700;
		line-height: 1;
	}

	.dark {
		background: var(--ink);
		color: var(--white);
	}

	.accent {
		background: var(--blue);
		color: var(--white);
	}
</style>
