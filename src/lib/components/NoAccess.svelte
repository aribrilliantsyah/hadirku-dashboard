<script lang="ts">
	import { session } from '#lib/session.svelte.js';
	import { ShieldOff } from '@lucide/svelte';

	let { who }: { who: string } = $props();
</script>

<div class="card denied">
	<ShieldOff size={22} />
	<div>
		<strong>Halaman ini untuk {who}.</strong>
		<p class="muted">Anda masuk sebagai {session.me?.name}. Kembali ke <a href="/">Beranda</a>.</p>
	</div>
</div>

<style>
	.denied {
		display: flex;
		gap: 12px;
		align-items: flex-start;
		max-width: 520px;
		color: var(--muted);
	}

	strong {
		color: var(--ink);
	}
</style>
