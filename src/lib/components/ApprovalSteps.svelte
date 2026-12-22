<script lang="ts">
	import { get } from '#lib/api.js';
	import { dateTime, initials } from '#lib/format.js';
	import type { ApprovalStep } from '#lib/types.js';

	let { id, submittedBy }: { id: number; submittedBy?: string } = $props();

	let steps = $state<ApprovalStep[] | null>(null);
	let error = $state<string | null>(null);

	$effect(() => {
		steps = null;
		error = null;
		get<ApprovalStep[]>(`/submissions/${id}/approvals`)
			.then((s) => (steps = s))
			.catch((e) => (error = e.message));
	});

	const who = (s: ApprovalStep) => s.decided_by_name ?? s.approver_name ?? 'HRD';
	// Only the first pending step is waiting; later ones have not been reached,
	// and after a rejection the rest are never reached.
	let current = $derived(steps?.find((s) => s.status === 'pending')?.step);
	let closed = $derived(steps?.some((s) => s.status === 'rejected') ?? false);
	const outcome = (s: ApprovalStep) =>
		s.status === 'approved'
			? `Disetujui ${dateTime(s.decided_at)}`
			: s.status === 'rejected'
				? `Ditolak ${dateTime(s.decided_at)}`
				: closed
					? 'Tidak dilanjutkan'
					: s.step === current
						? 'Menunggu keputusan'
						: 'Berikutnya';
	const last = (s: ApprovalStep) => steps?.at(-1)?.step === s.step;
</script>

{#if error}
	<p class="muted small">{error}</p>
{:else if !steps}
	<p class="muted small">Memuat tahap persetujuan…</p>
{:else}
	<ol class="steps">
		{#if submittedBy}
			<li class="done">
				<span class="dot">{initials(submittedBy)}</span>
				<div><strong>{submittedBy}</strong><span>Mengajukan</span></div>
			</li>
		{/if}
		{#each steps as s (s.step)}
			<li class={[s.status, { later: s.status === 'pending' && (closed || s.step !== current) }]}>
				<span class="dot">{s.stage === 'hrd' && !s.decided_by_name ? 'HR' : initials(who(s))}</span>
				<div>
					<strong>{who(s)}{s.stage === 'hrd' || last(s) ? ' (tahap akhir)' : ''}</strong>
					<span>{outcome(s)}</span>
				</div>
			</li>
		{:else}
			<li class="approved">
				<span class="dot">HR</span>
				<div><strong>Disetujui langsung</strong><span>Diajukan oleh HRD tanpa atasan</span></div>
			</li>
		{/each}
	</ol>
{/if}

<style>
	.steps {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
	}

	li {
		position: relative;
		display: flex;
		gap: 10px;
		padding-bottom: 12px;
	}

	li:not(:last-child)::before {
		content: '';
		position: absolute;
		left: 13px;
		top: 28px;
		bottom: 0;
		width: 2px;
		background: var(--line);
	}

	li.done::before,
	li.approved::before {
		background: var(--blue);
	}

	.dot {
		flex: none;
		display: grid;
		place-items: center;
		width: 28px;
		height: 28px;
		border-radius: 50%;
		font-size: 11px;
		font-weight: 800;
		background: #eceff4;
		color: #3f4a5c;
	}

	.done .dot,
	.approved .dot {
		background: var(--blue);
		color: var(--white);
	}

	.pending .dot {
		background: var(--late-soft);
		color: var(--late);
	}

	.later .dot {
		background: #eceff4;
		color: #3f4a5c;
	}

	.rejected .dot {
		background: var(--error-soft);
		color: var(--error);
	}

	strong {
		display: block;
		font-size: 13px;
	}

	span:not(.dot) {
		display: block;
		font-size: 12px;
		color: var(--muted);
	}
</style>
