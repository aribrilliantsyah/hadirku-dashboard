<script lang="ts">
	import { session } from '#lib/state/session.svelte.js';
	import { KeyRound } from '#lib/components/ui/icons.js';

	let { who }: { who: string } = $props();
</script>

<div class="wrap">
	<div class="card denied">
		<div class="icon-wrap" aria-hidden="true">
			<KeyRound size={22} strokeWidth={1.75} />
		</div>
		<h1>Halaman ini khusus {who}</h1>
		<p class="muted">
			Akun Anda ({session.me?.name}) tidak memiliki hak akses untuk membuka menu ini. Hubungi admin (IT) bila peran Anda perlu diperbarui.
		</p>
		<a class="btn primary" href="/">Kembali ke Beranda</a>
	</div>
</div>

<style>
	.wrap {
		display: grid;
		place-items: center;
		min-height: calc(100vh - 120px);
	}

	.denied {
		display: grid;
		gap: 14px;
		justify-items: start;
		width: min(440px, 100%);
		padding: 32px;
		border-radius: var(--radius);
	}

	.icon-wrap {
		display: grid;
		place-items: center;
		width: 48px;
		height: 48px;
		border-radius: var(--radius-full);
		background: var(--late-soft);
		color: var(--late);
	}

	h1 {
		font-size: 18px;
		font-weight: 800;
		line-height: 1.3;
		color: var(--ink);
	}

	p {
		font-size: 13px;
		line-height: 1.5;
	}
</style>
