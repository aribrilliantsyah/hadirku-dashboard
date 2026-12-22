<script lang="ts">
	import type { Status } from '#lib/types.js';

	let { status }: { status: Status | 'hadir' | 'terlambat' | 'izin' | 'absen' | 'libur' | 'lembur' } = $props();

	const labels: Record<string, [string, string]> = {
		pending: ['Menunggu', 'warn'],
		approved: ['Disetujui', 'ok'],
		rejected: ['Ditolak', 'bad'],
		cancelled: ['Dibatalkan', 'off'],
		hadir: ['Hadir', 'ok'],
		terlambat: ['Terlambat', 'warn'],
		izin: ['Izin', 'off'],
		absen: ['Tanpa keterangan', 'bad'],
		libur: ['Libur', 'off'],
		lembur: ['Lembur', 'ok']
	};
	let [label, tone] = $derived(labels[status] ?? [status, 'off']);
</script>

<span class="chip {tone}">{label}</span>

<style>
	.chip {
		display: inline-block;
		padding: 2px 8px;
		border-radius: var(--r-sm);
		font-size: 12px;
		font-weight: 700;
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
		background: #eceff4;
		color: #3f4a5c;
	}
</style>
