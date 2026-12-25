<script lang="ts">
	import type { Status } from '#lib/types/index.js';

	let { status }: { status: Status | 'hadir' | 'terlambat' | 'izin' | 'absen' | 'libur' | 'lembur' } = $props();

	const labels: Record<string, [string, string]> = {
		pending: ['Menunggu', 'warn'],
		approved: ['Disetujui', 'ok'],
		rejected: ['Ditolak', 'bad'],
		cancelled: ['Dibatalkan', 'off'],
		hadir: ['Hadir', 'ok'],
		terlambat: ['Terlambat', 'warn'],
		izin: ['Izin', 'off'],
		absen: ['Belum absen', 'bad'],
		libur: ['Libur', 'off'],
		lembur: ['Lembur', 'ok']
	};
	let [label, tone] = $derived(labels[status] ?? [status, 'off']);
</script>

<span class="chip {tone}">{label}</span>

<style>
	.chip {
		display: inline-flex;
		align-items: center;
		padding: 3px 10px;
		border-radius: var(--radius);
		font-size: 12px;
		font-weight: 700;
		line-height: 1.25;
		white-space: nowrap;
	}

	.ok {
		background: var(--blue-soft);
		color: var(--blue-ink);
	}

	.warn {
		background: var(--late-soft);
		color: var(--late);
	}

	.bad {
		background: var(--error-soft);
		color: var(--error);
	}

	.off {
		background: var(--off-soft);
		color: var(--label);
	}
</style>
