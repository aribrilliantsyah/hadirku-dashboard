<script lang="ts">
	import { submissionService } from '#lib/services/index.js';
	import { session } from '#lib/state/session.svelte.js';
	import { Action } from '#lib/state/resource.svelte.js';
	import { PagedList } from '#lib/state/paged.svelte.js';
	import { dateLong, dateShort, duration, minutesBetween, time, todayISO } from '#lib/utils/format.js';
	import type { NamedSubmission } from '#lib/types/index.js';
	import Avatar from '#lib/components/ui/Avatar.svelte';
	import ConfirmDialog from '#lib/components/ui/ConfirmDialog.svelte';
	import Dialog from '#lib/components/ui/Dialog.svelte';
	import NoAccess from '#lib/components/ui/NoAccess.svelte';
	import PagedState from '#lib/components/ui/PagedState.svelte';
	import Pagination from '#lib/components/ui/Pagination.svelte';
	import SearchBox from '#lib/components/ui/SearchBox.svelte';
	import StatusChip from '#lib/components/ui/StatusChip.svelte';
	import ApprovalSteps from '#lib/components/domain/ApprovalSteps.svelte';
	import MemberPicker from '#lib/components/domain/MemberPicker.svelte';
	import { Calendar, Network } from '#lib/components/ui/icons.js';

	const list = new PagedList<NamedSubmission>(submissionService.filedOvertimeEndpoint, { status: '', from: '', to: '' });
	list.track();

	let picked = $state(new Map<number, string>());
	let day = $state(todayISO());
	let reason = $state('');
	const submit = new Action();
	let result = $state<{ ok: string[]; failed: string[] } | null>(null);

	async function send(e: SubmitEvent) {
		e.preventDefault();
		if (!picked.size) return;
		const ok: string[] = [];
		const failed: string[] = [];
		await submit.run(async () => {
			for (const [id, name] of picked) {
				try {
					await submissionService.create({ kind: 'overtime', user_id: id, work_date: day, reason: reason.trim() });
					ok.push(name);
				} catch (err) {
					failed.push(`${name}: ${(err as Error).message}`);
				}
			}
		});
		result = { ok, failed };
		picked = new Map([...picked].filter(([, name]) => failed.some((f) => f.startsWith(`${name}:`))));
		if (!failed.length) reason = '';
		list.reload();
	}

	const act = new Action();
	let cancelTarget = $state<NamedSubmission | null>(null);
	let cancelOpen = $state(false);
	function askCancel(s: NamedSubmission) {
		cancelTarget = s;
		cancelOpen = true;
	}
	async function confirmCancel() {
		if (!cancelTarget) return;
		const s = cancelTarget;
		if (await act.run(() => submissionService.cancel(s.id), 'Pengajuan lembur dibatalkan.')) {
			cancelOpen = false;
			cancelTarget = null;
			list.reload();
		}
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
							<tr><th>Untuk</th><th>Tanggal</th><th>Jam</th><th>Status</th><th>Aksi</th></tr>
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
									<td class="nowrap">{dateShort(s.work_date)}</td>
									<td class="mono">
										{#if s.overtime_start && s.overtime_end}
											{time(s.overtime_start)} sampai {time(s.overtime_end)}
										{:else if s.overtime_start}
											Mulai {time(s.overtime_start)}
										{:else}
											<span class="muted">Belum dimulai</span>
										{/if}
									</td>
									<td class="nowrap"><StatusChip status={s.status} /></td>
									<td class="row-act">
										{#if s.status === 'pending'}
											<button class="link danger" type="button" disabled={act.busy} onclick={() => askCancel(s)}>Batalkan</button>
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

	<ConfirmDialog
		bind:open={cancelOpen}
		title="Batalkan lembur tim?"
		message="Apakah Anda yakin ingin membatalkan pengajuan lembur ini?"
		description="Pengajuan lembur yang dibatalkan tidak akan diproses lagi dan anggota tim tidak dapat memulai sesi lembur ini."
		details={cancelTarget
			? [
					{ label: 'Anggota', value: cancelTarget.user_name },
					{ label: 'Tanggal', value: dateLong(cancelTarget.work_date) },
					{ label: 'Pekerjaan', value: cancelTarget.reason, wide: true }
				]
			: []}
		confirmLabel="Ya, batalkan"
		cancelLabel="Kembali"
		busyLabel="Membatalkan…"
		busy={act.busy}
		onconfirm={confirmCancel}
	/>
{/if}

<style>
	.notice {
		margin-bottom: 12px;
	}

	.split {
		display: grid;
		grid-template-columns: minmax(300px, 360px) minmax(0, 1fr);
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
		padding: 10px 12px;
		border-radius: var(--radius);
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
		min-height: 40px;
		padding: 6px 36px 6px 12px;
		border-width: 1px;
		border-radius: var(--radius);
		font-size: 13px;
		font-weight: 700;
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
		border-radius: var(--radius);
		background: var(--mist);
	}

	.summary-box strong {
		font-size: 14px;
		font-weight: 600;
	}

	.summary-box p {
		font-size: 13px;
	}

	.steps-title {
		font-size: 14px;
		font-weight: 800;
	}

	@media (max-width: 1180px) {
		.split {
			grid-template-columns: 1fr;
		}
	}
</style>
