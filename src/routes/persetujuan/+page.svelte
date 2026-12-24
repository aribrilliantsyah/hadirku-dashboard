<script lang="ts">
	import { page } from '$app/state';
	import { replaceState } from '$app/navigation';
	import { api, get, download } from '#lib/api.js';
	import { session } from '#lib/session.svelte.js';
	import { Action } from '#lib/resource.svelte.js';
	import { PagedList } from '#lib/paged.svelte.js';
	import { dateShort, dateLong, dateTime, initials } from '#lib/format.js';
	import type { PendingApproval, DecidedApproval, ApprovalStep } from '#lib/types.js';
	import Avatar from '#lib/components/Avatar.svelte';
	import StatusChip from '#lib/components/StatusChip.svelte';
	import ApprovalSteps from '#lib/components/ApprovalSteps.svelte';
	import SearchBox from '#lib/components/SearchBox.svelte';
	import Pagination from '#lib/components/Pagination.svelte';
	import PagedState from '#lib/components/PagedState.svelte';
	import { Check, X, Paperclip, Funnel, ChevronRight } from '@lucide/svelte';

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
	let selected = $derived(rows.find((r) => r.id === selectedId) ?? rows[0]);

	// The full step list says whether this decision is the last one.
	let steps = $state<ApprovalStep[]>([]);
	$effect(() => {
		const id = selected?.id;
		steps = [];
		if (id) get<ApprovalStep[]>(`/submissions/${id}/approvals`).then((s) => (steps = s)).catch(() => {});
	});
	let finalStep = $derived(steps.length > 0 && selected !== undefined && 'step' in selected && steps.at(-1)!.step === selected.step);

	const label = (s: PendingApproval) => (s.kind === 'overtime' ? 'Lembur' : (s.absence_type_name ?? 'Izin'));
	let meBadge = $derived(session.me ? `${initials(session.me.name)} ${session.me.role === 'hrd' ? 'HRD' : 'Atasan'}` : 'HRD');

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
		<p>
			{#if tab === 'pending'}
				{session.pending.toLocaleString('id-ID')} menunggu keputusan Anda. Setiap atasan menyetujui bergantian; HRD memberi persetujuan terakhir.
			{:else}
				Riwayat pengajuan yang sudah Anda setujui atau tolak.
			{/if}
		</p>
	</div>
	<div class="head-controls">
		{#key tab}
			<SearchBox list={list as PagedList<unknown, unknown>} compact label="Cari pengajuan" placeholder="Cari nama, alasan, atau jenis izin" />
		{/key}
		<div class="pills head-pills" role="group" aria-label="Tampilan">
			<button type="button" aria-pressed={tab === 'pending'} onclick={() => show('pending')}>
				Perlu persetujuan saya <span class="count">{session.pending.toLocaleString('id-ID')}</span>
			</button>
			<button type="button" aria-pressed={tab === 'decided'} onclick={() => show('decided')}>Sudah diputuskan</button>
		</div>
		<span class="chip-select">
			<Funnel size={14} strokeWidth={1.75} aria-hidden="true" />
			{#if tab === 'pending'}
				<select aria-label="Saring jenis" value={pending.filters.kind} onchange={(e) => pending.setFilter('kind', e.currentTarget.value)}>
					<option value="">Semua jenis</option>
					<option value="absence">Izin</option>
					<option value="overtime">Lembur</option>
				</select>
			{:else}
				<select aria-label="Saring keputusan" value={decided.filters.decision} onchange={(e) => decided.setFilter('decision', e.currentTarget.value)}>
					<option value="">Semua keputusan</option>
					<option value="approved">Disetujui</option>
					<option value="rejected">Ditolak</option>
				</select>
			{/if}
		</span>
	</div>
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
						<th>{tab === 'pending' ? 'Untuk' : 'Karyawan'}</th>
						<th>Jenis</th>
						<th>Tanggal</th>
						<th>{tab === 'pending' ? 'Tahap persetujuan' : 'Keputusan Anda'}</th>
					</tr>
				</thead>
				<tbody>
					{#each rows as s (s.id + '-' + s.step)}
						<tr class={{ selected: selected?.id === s.id }} onclick={() => (selectedId = s.id)}>
							<td>
								<button class="row-btn" type="button" onclick={() => (selectedId = s.id)} aria-pressed={selected?.id === s.id}>
									<span class="person">
										<Avatar name={s.user_name} />
										<span>
											<strong>{s.user_name}</strong>
											<span>{s.submitted_by === s.user_id ? 'Diajukan sendiri' : `Diajukan ${s.submitted_by_name}`}</span>
										</span>
									</span>
								</button>
							</td>
							<td>{label(s)}</td>
							<td>{dateShort(s.work_date)}</td>
							<td>
								{#if 'decision' in s}
									<StatusChip status={(s as DecidedApproval).decision} />
								{:else}
									<span class="stage-chips">
										{#if s.step > 1}
											<span class="stage-pill done">Tahap 1–{s.step - 1}</span>
										{/if}
										<span class="stage-pill wait">{s.stage === 'hrd' ? meBadge : `Tahap ${s.step}`}</span>
									</span>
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
			<div class="detail-head">
				<div class="person">
					<Avatar name={selected.user_name} size={32} />
					<div>
						<strong>{selected.user_name}</strong>
						<span>{selected.submitted_by === selected.user_id ? 'Diajukan sendiri' : `Diajukan ${selected.submitted_by_name}`}</span>
					</div>
				</div>
				<StatusChip status={'decision' in selected ? (selected as DecidedApproval).decision : selected.status} />
			</div>

			<div class="kv-list">
				<div class="kv"><span>Jenis</span><strong>{label(selected)}</strong></div>
				<div class="kv"><span>Tanggal</span><strong>{dateLong(selected.work_date)}</strong></div>
				{#if selected.created_at}
					<div class="kv"><span>Diajukan</span><strong>{dateTime(selected.created_at)}</strong></div>
				{/if}
			</div>

			<div class="reason-block">
				<span class="muted small">Alasan</span>
				<p class="reason">{selected.reason}</p>
			</div>

			{#if selected.cut_leave}
				<div class="quota-box">
					<span class="quota-label">Jatah cuti</span>
					<span class="quota-val">
						<span>Memotong</span>
						<ChevronRight size={14} strokeWidth={2} aria-hidden="true" />
						<strong>1 hari</strong>
					</span>
				</div>
			{/if}

			{#if selected.attachment}
				<button class="btn sm attach-btn" type="button" onclick={() => download(`/uploads/${selected!.attachment}`, 'lampiran')}>
					<Paperclip size={15} strokeWidth={1.75} />Unduh lampiran ({selected.attachment})
				</button>
			{/if}

			<hr class="divider" />
			<h2>Tahap persetujuan</h2>
			<ApprovalSteps id={selected.id} submittedBy={selected.submitted_by_name} />

			{#if 'decision' in selected}
				<div class="decided-banner">
					Anda memutuskan pada {dateTime((selected as DecidedApproval).decided_at)}.
				</div>
			{:else}
				<p class="muted small">
					{finalStep ? 'Keputusan Anda adalah tahap terakhir.' : 'Setelah Anda setujui, pengajuan lanjut ke tahap berikutnya.'}
				</p>
				<div class="decide">
					<button class="btn danger" type="button" disabled={act.busy} onclick={() => decide(selected as PendingApproval, 'rejected')}>
						<X size={16} strokeWidth={2} />Tolak
					</button>
					<button class="btn primary" type="button" disabled={act.busy} onclick={() => decide(selected as PendingApproval, 'approved')}>
						<Check size={16} strokeWidth={2} />Setujui
					</button>
				</div>
			{/if}
		</aside>
	{/if}
</div>

<style>
	.head-pills {
		margin-bottom: 0;
	}

	.notice {
		margin-bottom: 12px;
	}

	.split {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 380px;
		gap: 16px;
		align-items: start;
	}

	.split > .table-wrap:only-child {
		grid-column: 1 / -1;
	}

	tbody tr {
		cursor: pointer;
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
		padding: 18px;
	}

	.detail-head {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 10px;
	}

	.kv-list {
		display: grid;
		gap: 8px;
	}

	.kv {
		display: flex;
		justify-content: space-between;
		gap: 12px;
		font-size: 13px;
	}

	.kv span {
		color: var(--muted);
	}

	.kv strong {
		font-weight: 600;
		text-align: right;
	}

	.reason-block {
		display: grid;
		gap: 4px;
	}

	.reason {
		padding: 10px 12px;
		border-radius: var(--r-md);
		background: var(--mist);
		font-size: 13px;
		overflow-wrap: anywhere;
	}

	.quota-box {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		padding: 12px;
		border-radius: var(--r);
		background: var(--mist);
	}

	.quota-label {
		font-size: 12px;
		font-weight: 700;
		color: var(--ink);
	}

	.quota-val {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-size: 13px;
		font-weight: 600;
		color: var(--muted);
	}

	.quota-val strong {
		font-size: 16px;
		font-weight: 800;
		color: var(--blue);
	}

	.attach-btn {
		justify-self: start;
	}

	.divider {
		border: 0;
		border-top: 1px solid var(--line);
		margin: 0;
	}

	.detail h2 {
		font-size: 12px;
		font-weight: 700;
		color: var(--label);
	}

	.decided-banner {
		padding: 10px 12px;
		border-radius: var(--r-md);
		background: var(--blue-soft);
		color: var(--blue-ink);
		font-size: 12px;
		font-weight: 600;
	}

	.decide {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
	}

	@media (max-width: 1120px) {
		.split {
			grid-template-columns: 1fr;
		}

		.detail {
			position: static;
		}
	}
</style>
