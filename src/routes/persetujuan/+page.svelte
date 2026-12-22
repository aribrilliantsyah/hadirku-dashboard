<script lang="ts">
	import { page } from '$app/state';
	import { replaceState } from '$app/navigation';
	import { api, get, download } from '#lib/api.js';
	import { session } from '#lib/session.svelte.js';
	import { Action } from '#lib/resource.svelte.js';
	import { PagedList } from '#lib/paged.svelte.js';
	import { dateShort, dateLong, dateTime } from '#lib/format.js';
	import type { PendingApproval, DecidedApproval, ApprovalStep } from '#lib/types.js';
	import Avatar from '#lib/components/Avatar.svelte';
	import StatusChip from '#lib/components/StatusChip.svelte';
	import ApprovalSteps from '#lib/components/ApprovalSteps.svelte';
	import SearchBox from '#lib/components/SearchBox.svelte';
	import Pagination from '#lib/components/Pagination.svelte';
	import PagedState from '#lib/components/PagedState.svelte';
	import { Check, X, Paperclip } from '@lucide/svelte';

	let tab = $state<'pending' | 'decided'>(page.url.searchParams.get('tab') === 'decided' ? 'decided' : 'pending');
	const pending = new PagedList<PendingApproval>('/approvals', { kind: '', sort: 'oldest' });
	const decided = new PagedList<DecidedApproval>('/approvals/decided', { kind: '', decision: '' }, 'd');
	pending.track();
	decided.track();
	let list = $derived(tab === 'pending' ? pending : decided);

	function show(next: typeof tab) {
		tab = next;
		selectedId = null;
		const url = new URL(page.url.href);
		if (next === 'decided') url.searchParams.set('tab', 'decided');
		else url.searchParams.delete('tab');
		replaceState(url, page.state);
	}

	let rows = $derived<(PendingApproval | DecidedApproval)[]>(list.items);
	let selectedId = $state<number | null>(null);
	let selected = $derived(rows.find((r) => r.id === selectedId) ?? (tab === 'pending' ? rows[0] : undefined));

	// The full step list says whether this decision is the last one.
	let steps = $state<ApprovalStep[]>([]);
	$effect(() => {
		const id = selected?.id;
		steps = [];
		if (id) get<ApprovalStep[]>(`/submissions/${id}/approvals`).then((s) => (steps = s)).catch(() => {});
	});
	let finalStep = $derived(steps.length > 0 && selected !== undefined && 'step' in selected && steps.at(-1)!.step === selected.step);

	const label = (s: PendingApproval) => (s.kind === 'overtime' ? 'Lembur' : (s.absence_type_name ?? 'Izin'));

	const act = new Action();
	async function decide(s: PendingApproval, status: 'approved' | 'rejected') {
		const verb = status === 'approved' ? 'disetujui' : 'ditolak';
		const ok = await act.run(
			() => api('POST', `/submissions/${s.id}/decision`, { status }),
			`${label(s)} ${s.user_name} ${verb}.`
		);
		if (ok) {
			selectedId = null;
			// Decisions remove the row from this page; the next row on the page becomes selected.
			await Promise.all([pending.reload(), decided.reload(), session.refreshPending()]);
		}
	}
</script>

<div class="page-head">
	<div>
		<h1>Perlu persetujuan</h1>
		<p>Setiap atasan menyetujui bergantian; HRD memberi persetujuan terakhir.</p>
	</div>
</div>

<div class="pills" role="group" aria-label="Tampilan">
	<button type="button" aria-pressed={tab === 'pending'} onclick={() => show('pending')}>
		Menunggu Anda ({session.pending.toLocaleString('id-ID')})
	</button>
	<button type="button" aria-pressed={tab === 'decided'} onclick={() => show('decided')}>Sudah diputuskan</button>
</div>

<div class="toolbar">
	{#key tab}
		<SearchBox list={list as PagedList<unknown, unknown>} label="Cari pengajuan" placeholder="Cari nama, alasan, atau jenis izin" />
	{/key}
	<label class="filter">
		<span>Jenis</span>
		<select value={list.filters.kind} onchange={(e) => list.setFilter('kind', e.currentTarget.value)}>
			<option value="">Semua</option>
			<option value="absence">Izin</option>
			<option value="overtime">Lembur</option>
		</select>
	</label>
	{#if tab === 'pending'}
		<label class="filter">
			<span>Urutkan</span>
			<select value={pending.filters.sort} onchange={(e) => pending.setFilter('sort', e.currentTarget.value)}>
				<option value="oldest">Diajukan paling lama</option>
				<option value="newest">Diajukan paling baru</option>
				<option value="work_date">Tanggal kerja terdekat</option>
			</select>
		</label>
	{:else}
		<label class="filter">
			<span>Keputusan</span>
			<select value={decided.filters.decision} onchange={(e) => decided.setFilter('decision', e.currentTarget.value)}>
				<option value="">Semua</option>
				<option value="approved">Disetujui</option>
				<option value="rejected">Ditolak</option>
			</select>
		</label>
	{/if}
</div>

{#if act.error}<div class="notice error" role="alert">{act.error}</div>{/if}
{#if act.done}<div class="notice info" role="status">{act.done}</div>{/if}

<div class="split">
	<div class="table-wrap">
		<PagedState list={list as PagedList<unknown, unknown>} what="pengajuan">
			{#snippet empty()}
				<p class="empty">
					<strong>{tab === 'pending' ? 'Tidak ada yang menunggu Anda.' : 'Belum ada keputusan.'}</strong>
					{tab === 'pending' ? 'Pengajuan baru muncul di sini saat tiba di tahap Anda.' : 'Pengajuan yang Anda setujui atau tolak muncul di sini.'}
				</p>
			{/snippet}
				<table>
					<thead>
						<tr>
							<th>Karyawan</th><th>Jenis</th><th>Tanggal</th><th>Diajukan oleh</th>
							<th>{tab === 'pending' ? 'Tahap' : 'Keputusan Anda'}</th>
						</tr>
					</thead>
					<tbody>
						{#each rows as s (s.id + '-' + s.step)}
							<tr class={{ selected: selected?.id === s.id }}>
								<td>
									<button class="row-btn" type="button" onclick={() => (selectedId = s.id)} aria-pressed={selected?.id === s.id}>
										<span class="person"><Avatar name={s.user_name} /><strong>{s.user_name}</strong></span>
									</button>
								</td>
								<td>{label(s)}</td>
								<td>{dateShort(s.work_date)}</td>
								<td>{s.submitted_by === s.user_id ? 'Sendiri' : s.submitted_by_name}</td>
								<td>
									{#if 'decision' in s}
										<StatusChip status={(s as DecidedApproval).decision} />
									{:else}
										<span class="muted">Tahap {s.step}{s.stage === 'hrd' ? ', HRD' : ''}</span>
									{/if}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
				<Pagination list={list as PagedList<unknown, unknown>} noun="pengajuan" />
		</PagedState>
	</div>

		{#if selected}
			<aside class="card detail" aria-label="Detail pengajuan">
				<div class="person">
					<Avatar name={selected.user_name} dark size={40} />
					<div>
						<strong>{selected.user_name}</strong>
						<span>{label(selected)}, {dateLong(selected.work_date)}</span>
					</div>
				</div>
				<p class="reason">{selected.reason}</p>
				{#if selected.cut_leave}<p class="muted small">Memotong 1 hari jatah cuti saat disetujui di tahap akhir.</p>{/if}
				{#if selected.attachment}
					<button class="btn sm" type="button" onclick={() => download(`/uploads/${selected!.attachment}`, 'lampiran')}>
						<Paperclip size={16} />Unduh lampiran
					</button>
				{/if}
				<h2>Tahap persetujuan</h2>
				<ApprovalSteps id={selected.id} submittedBy={selected.submitted_by_name} />
				{#if 'decision' in selected}
					<p class="muted small">Anda memutuskan {dateTime((selected as DecidedApproval).decided_at)}.</p>
				{:else}
					<p class="muted small">
						{finalStep ? 'Keputusan Anda adalah tahap terakhir.' : 'Setelah Anda setujui, pengajuan lanjut ke tahap berikutnya.'}
					</p>
					<div class="decide">
						<button class="btn danger" type="button" disabled={act.busy} onclick={() => decide(selected as PendingApproval, 'rejected')}>
							<X size={16} />Tolak
						</button>
						<button class="btn primary" type="button" disabled={act.busy} onclick={() => decide(selected as PendingApproval, 'approved')}>
							<Check size={16} />Setujui
						</button>
					</div>
				{/if}
			</aside>
		{/if}
</div>

<style>
	.notice {
		margin-bottom: 12px;
	}

	.split {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 360px;
		gap: 16px;
		align-items: start;
	}

	.split > .table-wrap:only-child {
		grid-column: 1 / -1;
	}

	.row-btn {
		border: 0;
		background: none;
		padding: 0;
		font: inherit;
		color: inherit;
		text-align: left;
		cursor: pointer;
	}

	.row-btn:hover strong {
		color: var(--blue);
	}

	tr.selected td {
		background: var(--blue-soft);
	}

	.detail {
		position: sticky;
		top: 16px;
		display: grid;
		gap: 12px;
	}

	.detail h2 {
		font-size: 14px;
		font-weight: 800;
		margin-top: 4px;
	}

	.reason {
		padding: 10px 12px;
		border-radius: var(--r);
		background: var(--mist);
		overflow-wrap: anywhere;
	}

	.decide {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
	}

	@media (max-width: 1100px) {
		.split {
			grid-template-columns: 1fr;
		}

		.detail {
			position: static;
		}
	}
</style>
