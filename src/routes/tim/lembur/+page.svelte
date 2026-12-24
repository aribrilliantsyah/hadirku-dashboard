<script lang="ts">
	import { api } from '#lib/api.js';
	import { session } from '#lib/session.svelte.js';
	import { Action } from '#lib/resource.svelte.js';
	import { PagedList } from '#lib/paged.svelte.js';
	import { dateShort, dateLong, todayISO, time, duration, minutesBetween } from '#lib/format.js';
	import type { NamedSubmission } from '#lib/types.js';
	import Avatar from '#lib/components/Avatar.svelte';
	import StatusChip from '#lib/components/StatusChip.svelte';
	import Dialog from '#lib/components/Dialog.svelte';
	import ApprovalSteps from '#lib/components/ApprovalSteps.svelte';
	import NoAccess from '#lib/components/NoAccess.svelte';
	import MemberPicker from '#lib/components/MemberPicker.svelte';
	import SearchBox from '#lib/components/SearchBox.svelte';
	import Pagination from '#lib/components/Pagination.svelte';
	import PagedState from '#lib/components/PagedState.svelte';
	import { Network, Calendar } from '@lucide/svelte';

	// Overtime the signed-in supervisor filed for direct reports.
	const list = new PagedList<NamedSubmission>('/submissions?scope=filed&kind=overtime&sort=work_date', { status: '', from: '', to: '' });
	list.track();

	let picked = $state(new Map<number, string>());
	let day = $state(todayISO());
	let reason = $state('');
	const submit = new Action();
	let result = $state<{ ok: string[]; failed: string[] } | null>(null);

	// One request per member; the API files each through that member's approval steps.
	async function send(e: SubmitEvent) {
		e.preventDefault();
		if (!picked.size) return;
		const ok: string[] = [];
		const failed: string[] = [];
		await submit.run(async () => {
			for (const [id, name] of picked) {
				try {
					await api('POST', '/submissions', { kind: 'overtime', user_id: id, work_date: day, reason: reason.trim() });
					ok.push(name);
				} catch (err) {
					failed.push(`${name}: ${(err as Error).message}`);
				}
			}
		});
		result = { ok, failed };
		// Keep only the members that failed, so the person can fix the date and resend.
		picked = new Map([...picked].filter(([, name]) => failed.some((f) => f.startsWith(`${name}:`))));
		if (!failed.length) reason = '';
		list.reload();
	}

	const act = new Action();
	async function cancel(s: NamedSubmission) {
		if (!confirm(`Batalkan lembur ${s.user_name} tanggal ${dateShort(s.work_date)}?`)) return;
		if (await act.run(() => api('POST', `/submissions/${s.id}/decision`, { status: 'cancelled' }), 'Pengajuan lembur dibatalkan.')) list.reload();
	}

	let detail = $state<NamedSubmission | null>(null);
	let detailOpen = $state(false);
	let routeNote = $derived(
		session.topManager
			? 'Anda HRD tanpa atasan, jadi lembur ini langsung disetujui saat diajukan.'
			: session.me?.supervisor_name
				? `Lembur disetujui bertahap mulai dari ${session.me.supervisor_name}, lalu HRD.`
				: 'Lembur langsung menunggu persetujuan HRD.'
	);

	let monthFilter = $state('');
	function applyMonth(m: string) {
		monthFilter = m;
		if (!m) {
			list.setFilter('from', '');
			list.setFilter('to', '');
			return;
		}
		const [y, mo] = m.split('-').map(Number);
		const lastDay = new Date(y, mo, 0).getDate();
		list.setFilter('from', `${m}-01`);
		list.setFilter('to', `${m}-${String(lastDay).padStart(2, '0')}`);
	}
	let monthChipLabel = $derived(
		monthFilter
			? new Intl.DateTimeFormat('id-ID', { month: 'long' }).format(new Date(`${monthFilter}-01T00:00:00`))
			: 'Semua bulan'
	);
</script>

{#if !session.leads}
	<NoAccess who="atasan yang punya anggota tim" />
{:else}
	<div class="page-head">
		<div>
			<h1>Lembur tim</h1>
			<p>Ajukan lembur untuk anggota tim</p>
		</div>
	</div>

	{#if result && result.ok.length}
		<div class="notice info" role="status">
			Lembur diajukan untuk {result.ok.length > 5 ? `${result.ok.slice(0, 5).join(', ')}, dan ${result.ok.length - 5} lainnya` : result.ok.join(', ')}.
		</div>
	{/if}
	{#if act.error}<div class="notice error" role="alert">{act.error}</div>{/if}
	{#if act.done}<div class="notice info" role="status">{act.done}</div>{/if}

	<div class="split">
		<form class="card form-panel" onsubmit={send}>
			<h2>Ajukan lembur baru</h2>
			{#if result?.failed.length}
				<div class="notice error" role="alert">
					<div>
						<strong>Sebagian gagal diajukan.</strong>
						{#each result.failed as f (f)}<div>{f}</div>{/each}
					</div>
				</div>
			{/if}

			<MemberPicker bind:picked />

			<label class="field">
				Tanggal
				<input type="date" bind:value={day} required />
				<span class="hint">{day ? dateLong(day) : ''}</span>
			</label>

			<label class="field">
				Alasan
				<textarea bind:value={reason} required maxlength="2000" placeholder="Pekerjaan yang dikerjakan saat lembur"></textarea>
			</label>

			<div class="route-box">
				<Network size={16} strokeWidth={1.75} aria-hidden="true" />
				<span>{routeNote}</span>
			</div>

			<button class="btn primary submit-btn" type="submit" disabled={submit.busy || !picked.size}>
				{submit.busy ? 'Mengirim…' : picked.size > 1 ? `Ajukan lembur (${picked.size} orang)` : 'Ajukan lembur'}
			</button>
		</form>

		<section class="card list-panel">
			<div class="panel-head">
				<h2>Lembur yang Anda ajukan</h2>
				<div class="panel-controls">
					<SearchBox {list} compact label="Cari lembur" placeholder="Cari anggota atau pekerjaan" />
					<select
						class="status-select"
						aria-label="Filter status"
						value={list.filters.status}
						onchange={(e) => list.setFilter('status', e.currentTarget.value)}
					>
						<option value="">Semua status</option>
						<option value="pending">Menunggu</option>
						<option value="approved">Disetujui</option>
						<option value="rejected">Ditolak</option>
						<option value="cancelled">Dibatalkan</option>
					</select>
					<label class="month-chip" aria-label="Filter bulan">
						<Calendar size={14} strokeWidth={1.75} aria-hidden="true" />
						<span>{monthChipLabel}</span>
						<input type="month" value={monthFilter} onchange={(e) => applyMonth(e.currentTarget.value)} />
					</label>
				</div>
			</div>

			<div class="table-wrap">
				<PagedState {list} what="lembur">
					{#snippet empty()}
						<p class="empty">
							<strong>Belum ada lembur yang Anda ajukan.</strong>
							Pilih anggota tim dan tanggalnya di panel sebelah kiri.
						</p>
					{/snippet}
					<table>
						<thead>
							<tr><th>Untuk</th><th>Tanggal</th><th>Jam</th><th>Status</th><th><span class="sr-only">Aksi</span></th></tr>
						</thead>
						<tbody>
							{#each list.items as s (s.id)}
								<tr>
									<td>
										<div class="person">
											<Avatar name={s.user_name} />
											<div>
												<strong>{s.user_name}</strong>
												<span>{s.user_id === session.me?.id ? 'Diri sendiri' : 'Anggota tim'}</span>
											</div>
										</div>
									</td>
									<td>{dateShort(s.work_date)}</td>
									<td>
										{#if s.overtime_start && s.overtime_end}
											{time(s.overtime_start)} sampai {time(s.overtime_end)}
										{:else if s.overtime_start}
											Mulai {time(s.overtime_start)}
										{:else}
											<span class="muted">Belum dimulai</span>
										{/if}
									</td>
									<td><StatusChip status={s.status} /></td>
									<td class="row-act">
										{#if s.status === 'pending'}
											<button class="link danger" type="button" disabled={act.busy} onclick={() => cancel(s)}>Batalkan</button>
										{/if}
										<button class="link" type="button" onclick={() => ((detail = s), (detailOpen = true))}>Tahap</button>
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
					<Pagination {list} noun="lembur" />
				</PagedState>
			</div>
		</section>
	</div>

	<Dialog bind:open={detailOpen} width={500} title="Tahap persetujuan lembur">
		{#if detail}
			<div class="modal-body">
				<p class="muted subtitle">Lembur {detail.user_name}, {dateLong(detail.work_date)}</p>
				<div class="summary-box">
					<strong>Pekerjaan: {detail.reason}</strong>
					<p class="muted">
						{#if detail.overtime_start && detail.overtime_end}
							Durasi tercatat: {time(detail.overtime_start)} sampai {time(detail.overtime_end)} ({duration(minutesBetween(detail.overtime_start, detail.overtime_end))})
						{:else if detail.overtime_start}
							Sedang berjalan sejak {time(detail.overtime_start)}
						{:else}
							Durasi tercatat: belum dimulai
						{/if}
					</p>
				</div>
				<hr class="divider" />
				<h3 class="steps-title">Alur persetujuan</h3>
				<ApprovalSteps id={detail.id} submittedBy={detail.submitted_by_name} />
				<div class="actions end">
					<button class="btn" type="button" onclick={() => (detailOpen = false)}>Tutup</button>
				</div>
			</div>
		{/if}
	</Dialog>
{/if}

<style>
	.notice {
		margin-bottom: 12px;
	}

	.split {
		display: grid;
		grid-template-columns: minmax(320px, 400px) minmax(0, 1fr);
		gap: 16px;
		align-items: start;
	}

	.form-panel {
		display: grid;
		gap: 12px;
	}

	.route-box {
		display: flex;
		align-items: flex-start;
		gap: 8px;
		padding: 10px;
		border-radius: var(--r);
		background: var(--mist);
		font-size: 12px;
		color: var(--ink);
	}

	.route-box :global(svg) {
		flex: none;
		margin-top: 1px;
		color: var(--label);
	}

	.submit-btn {
		width: 100%;
		min-height: 42px;
	}

	.list-panel {
		display: grid;
		gap: 12px;
	}

	.panel-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		flex-wrap: wrap;
	}

	.panel-controls {
		display: flex;
		align-items: center;
		gap: 8px;
		flex-wrap: wrap;
	}

	.status-select {
		width: auto;
		min-height: 32px;
		padding: 4px 10px;
		border-width: 1px;
		border-radius: var(--r-md);
		font-size: 12px;
		font-weight: 700;
	}

	.row-act {
		white-space: nowrap;
		text-align: right;
	}

	.row-act .link {
		font-size: 12px;
	}

	.row-act .link + .link {
		margin-left: 12px;
	}

	.modal-body {
		display: grid;
		gap: 14px;
	}

	.subtitle {
		font-size: 13px;
		font-weight: 500;
	}

	.summary-box {
		display: grid;
		gap: 6px;
		padding: 12px 14px;
		border-radius: var(--r);
		background: var(--mist);
	}

	.summary-box strong {
		font-size: 14px;
		font-weight: 600;
	}

	.summary-box p {
		font-size: 13px;
	}

	.divider {
		border: 0;
		border-top: 1px solid var(--line);
		margin: 0;
	}

	.steps-title {
		font-size: 14px;
		font-weight: 800;
	}

	.end {
		justify-content: flex-end;
	}

	@media (max-width: 1050px) {
		.split {
			grid-template-columns: 1fr;
		}
	}
</style>
