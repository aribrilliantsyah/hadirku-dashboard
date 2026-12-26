<script lang="ts">
	import { page } from '$app/state';
	import { attendanceService, fileService, officeService, submissionService } from '#lib/services/index.js';
	import { session } from '#lib/state/session.svelte.js';
	import { Action, Resource } from '#lib/state/resource.svelte.js';
	import { PagedList } from '#lib/state/paged.svelte.js';
	import { dateLong, dateShort, duration, initials, minutesBetween, time, todayISO } from '#lib/utils/format.js';
	import type { Kind, NamedSubmission } from '#lib/types/index.js';
	import ConfirmDialog from '#lib/components/ui/ConfirmDialog.svelte';
	import Dialog from '#lib/components/ui/Dialog.svelte';
	import PagedState from '#lib/components/ui/PagedState.svelte';
	import Pagination from '#lib/components/ui/Pagination.svelte';
	import SearchBox from '#lib/components/ui/SearchBox.svelte';
	import StatusChip from '#lib/components/ui/StatusChip.svelte';
	import ApprovalSteps from '#lib/components/domain/ApprovalSteps.svelte';
	import { Paperclip } from '#lib/components/ui/icons.js';

	const list = new PagedList<NamedSubmission>(submissionService.mySubmissionsEndpoint, {
		kind: '',
		status: '',
		from: '',
		to: '',
		sort: 'newest'
	});
	list.track();

	const data = new Resource(async () => {
		const [types, balance] = await Promise.all([
			officeService.getAbsenceTypes(),
			attendanceService.getLeaveBalance()
		]);
		return { types, balance: balance.remaining };
	});

	const label = (s: NamedSubmission) => (s.kind === 'overtime' ? 'Lembur' : (s.absence_type_name ?? 'Izin'));
	const stageTone = (status: NamedSubmission['status']) =>
		status === 'approved' ? 'done' : status === 'pending' ? 'wait' : status === 'rejected' ? 'bad' : 'off';

	let stageLabel = $derived(
		session.topManager
			? `${initials(session.me?.name ?? 'HR')} HRD`
			: session.me?.supervisor_name
				? `${initials(session.me.supervisor_name)} · HRD`
				: 'HRD'
	);

	// Quick filter pill active state matching D9 design.
	let quickTab = $derived(
		list.filters.status === 'pending' && !list.filters.kind
			? 'pending'
			: list.filters.kind === 'absence' && !list.filters.status
				? 'absence'
				: list.filters.kind === 'overtime' && !list.filters.status
					? 'overtime'
					: !list.filters.kind && !list.filters.status
						? 'all'
						: ''
	);

	function setQuick(tab: 'all' | 'absence' | 'overtime' | 'pending') {
		if (tab === 'all') {
			list.setFilter('kind', '');
			list.setFilter('status', '');
		} else if (tab === 'pending') {
			list.setFilter('kind', '');
			list.setFilter('status', 'pending');
		} else {
			list.setFilter('kind', tab);
			list.setFilter('status', '');
		}
	}

	// Overtime is filed by the direct supervisor unless you lead a team or have no supervisor.
	let ownOvertime = $derived(!session.me?.supervisor_id || session.leads);

	// New submission modal state
	let formOpen = $state(page.url.searchParams.has('ajukan'));
	let kind = $state<Kind>('absence');
	let typeId = $state(0);
	let day = $state(todayISO());
	let reason = $state('');
	let file = $state<File | null>(null);
	const submit = new Action();

	let chosen = $derived(data.data?.types.find((t) => t.id === typeId));
	let leaveHint = $derived(
		kind === 'absence' && chosen?.cut_annual_leave && data.data
			? data.data.balance > 0
				? `Memotong jatah cuti: sisa ${data.data.balance} hari menjadi ${data.data.balance - 1} hari setelah disetujui.`
				: 'Jatah cuti tahun ini sudah habis, jadi pengajuan ini akan ditolak di tahap akhir.'
			: ''
	);
	let flowHint = $derived(
		session.topManager
			? 'Anda HRD tanpa atasan, jadi Anda menyetujui sendiri.'
			: session.me?.supervisor_name
				? `Disetujui bertahap mulai dari ${session.me!.supervisor_name}, lalu HRD.`
				: 'Langsung menunggu persetujuan HRD.'
	);

	$effect(() => {
		if (data.data && !typeId) typeId = data.data.types.find((t) => t.active)?.id ?? 0;
	});

	async function send(e: SubmitEvent) {
		e.preventDefault();
		const ok = await submit.run(async () => {
			const attachment = file ? await fileService.upload(file) : '';
			await submissionService.create({
				kind,
				work_date: day,
				reason: reason.trim(),
				attachment,
				...(kind === 'absence' ? { absence_type_id: typeId } : {})
			});
		}, 'Pengajuan terkirim.');

		if (ok) {
			reason = '';
			file = null;
			formOpen = false;
			list.reload();
			data.reload();
		}
	}

	// Detail drawer & row actions
	let detail = $state<NamedSubmission | null>(null);
	let detailOpen = $state(false);
	let cancelTarget = $state<NamedSubmission | null>(null);
	let cancelOpen = $state(false);
	const act = new Action();

	function askCancel(s: NamedSubmission) {
		cancelTarget = s;
		cancelOpen = true;
	}

	async function confirmCancel() {
		if (!cancelTarget) return;
		const s = cancelTarget;
		if (await act.run(() => submissionService.cancel(s.id), 'Pengajuan dibatalkan.')) {
			cancelOpen = false;
			cancelTarget = null;
			detailOpen = false;
			list.reload();
		}
	}

	async function overtime(s: NamedSubmission, step: 'start' | 'end') {
		const call = step === 'start' ? () => submissionService.startOvertime() : () => submissionService.endOvertime(s.id);
		if (await act.run(call, step === 'start' ? 'Lembur dimulai.' : 'Lembur selesai.')) list.reload();
	}
</script>

<div class="page-head">
	<div>
		<h1>Pengajuan saya</h1>
		<p>
			Izin diajukan sendiri. Lembur diajukan atasan langsung{ownOvertime ? ', atau sendiri karena Anda tidak punya atasan atau memimpin tim' : ''}.
		</p>
	</div>
	<div class="head-controls">
		<SearchBox {list} compact label="Cari pengajuan" placeholder="Cari alasan atau jenis izin" />
		<button class="btn primary" type="button" onclick={() => (formOpen = true)}>Ajukan izin</button>
	</div>
</div>

{#if act.error}<div class="notice error" role="alert">{act.error}</div>{/if}
{#if act.done || submit.done}<div class="notice info" role="status">{act.done ?? submit.done}</div>{/if}

<div class="filter-bar">
	<div class="pills" role="group" aria-label="Saring cepat">
		<button type="button" aria-pressed={quickTab === 'all'} onclick={() => setQuick('all')}>Semua</button>
		<button type="button" aria-pressed={quickTab === 'absence'} onclick={() => setQuick('absence')}>Izin</button>
		<button type="button" aria-pressed={quickTab === 'overtime'} onclick={() => setQuick('overtime')}>Lembur</button>
		<button type="button" aria-pressed={quickTab === 'pending'} onclick={() => setQuick('pending')}>Menunggu</button>
	</div>

	<div class="toolbar">
		<label class="filter">
			<span>Status</span>
			<select value={list.filters.status} onchange={(e) => list.setFilter('status', e.currentTarget.value)}>
				<option value="">Semua</option>
				<option value="pending">Menunggu</option>
				<option value="approved">Disetujui</option>
				<option value="rejected">Ditolak</option>
				<option value="cancelled">Dibatalkan</option>
			</select>
		</label>
		<label class="filter">
			<span>Dari</span>
			<input type="date" value={list.filters.from} onchange={(e) => list.setFilter('from', e.currentTarget.value)} />
		</label>
		<label class="filter">
			<span>Sampai</span>
			<input type="date" value={list.filters.to} onchange={(e) => list.setFilter('to', e.currentTarget.value)} />
		</label>
		<label class="filter">
			<span>Urutkan</span>
			<select value={list.filters.sort} onchange={(e) => list.setFilter('sort', e.currentTarget.value)}>
				<option value="newest">Diajukan terbaru</option>
				<option value="oldest">Diajukan terlama</option>
				<option value="work_date">Tanggal terbaru</option>
			</select>
		</label>
	</div>
</div>

<div class="table-wrap">
	<PagedState {list} what="pengajuan">
		{#snippet empty()}
			<p class="empty">
				<strong>Belum ada pengajuan.</strong>
				Ajukan izin sakit, cuti, atau keperluan keluarga dari tombol Ajukan izin.
			</p>
		{/snippet}
		<table>
			<thead>
				<tr><th>Jenis</th><th>Tanggal</th><th>Diajukan oleh</th><th>Tahap persetujuan</th><th>Status</th><th>Aksi</th></tr>
			</thead>
			<tbody>
				{#each list.items as s (s.id)}
					<tr>
						<td class="nowrap">{label(s)}</td>
						<td class="nowrap">{dateShort(s.work_date)}</td>
						<td class="nowrap">{s.submitted_by === s.user_id ? 'Sendiri' : s.submitted_by_name}</td>
						<td class="nowrap">
							<span class="stage-chips">
								<span class="stage-pill {stageTone(s.status)}">{stageLabel}</span>
							</span>
						</td>
						<td class="nowrap"><StatusChip status={s.status} /></td>
						<td class="row-act">
							{#if s.kind === 'overtime' && s.status === 'approved' && s.work_date === todayISO() && !s.overtime_start}
								<button class="link" type="button" disabled={act.busy} onclick={() => overtime(s, 'start')}>Mulai lembur</button>
							{:else if s.kind === 'overtime' && s.overtime_start && !s.overtime_end}
								<button class="link" type="button" disabled={act.busy} onclick={() => overtime(s, 'end')}>Akhiri lembur</button>
							{/if}
							{#if s.status === 'pending'}
								<button class="link danger" type="button" disabled={act.busy} onclick={() => askCancel(s)}>Batalkan</button>
							{/if}
							<button class="link" type="button" onclick={() => ((detail = s), (detailOpen = true))}>Detail</button>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
		<Pagination {list} noun="pengajuan" />
	</PagedState>
</div>

<Dialog bind:open={formOpen} width={540} title={ownOvertime ? 'Ajukan izin / lembur' : 'Ajukan izin'}>
	<form class="stack" onsubmit={send}>
		{#if ownOvertime}
			<div class="pills modal-pills" role="radiogroup" aria-label="Jenis pengajuan">
				<button type="button" aria-pressed={kind === 'absence'} onclick={() => (kind = 'absence')}>Izin</button>
				<button type="button" aria-pressed={kind === 'overtime'} onclick={() => (kind = 'overtime')}>Lembur</button>
			</div>
		{/if}
		{#if submit.error}<div class="notice error" role="alert">{submit.error}</div>{/if}
		<div class="grid-2">
			{#if kind === 'absence'}
				<label class="field">
					Jenis izin
					<select bind:value={typeId} required>
						{#each data.data?.types.filter((t) => t.active) ?? [] as t (t.id)}
							<option value={t.id}>{t.name}</option>
						{/each}
					</select>
				</label>
			{/if}
			<label class="field">
				Tanggal
				<input type="date" bind:value={day} required />
				<span class="hint">{day ? dateLong(day) : ''}</span>
			</label>
		</div>
		<label class="field">
			Alasan
			<textarea bind:value={reason} required maxlength="2000" placeholder={kind === 'overtime' ? 'Pekerjaan yang dikerjakan saat lembur' : 'Tulis alasan singkat'}></textarea>
		</label>
		{#if kind === 'absence'}
			<label class="field">
				Lampiran (opsional)
				<span class="upload-box">
					<Paperclip size={16} strokeWidth={1.75} aria-hidden="true" />
					<span>{file ? file.name : 'Pilih file — JPEG, PNG, atau PDF, maksimal 8 MB'}</span>
					<input type="file" accept="image/jpeg,image/png,application/pdf" onchange={(e) => (file = e.currentTarget.files?.[0] ?? null)} />
				</span>
			</label>
		{/if}
		<div class="info-box">{leaveHint ? `${leaveHint} ` : ''}{flowHint}</div>
		<div class="actions end">
			<button class="btn" type="button" onclick={() => (formOpen = false)}>Batal</button>
			<button class="btn primary" type="submit" disabled={submit.busy}>{submit.busy ? 'Mengirim…' : 'Kirim pengajuan'}</button>
		</div>
	</form>
</Dialog>

<Dialog bind:open={detailOpen} width={520} title="Detail pengajuan">
	{#if detail}
		<div class="detail-body">
			<dl class="facts">
				<div><dt>Jenis</dt><dd>{label(detail)}</dd></div>
				<div><dt>Tanggal</dt><dd>{dateLong(detail.work_date)}</dd></div>
				<div><dt>Status</dt><dd><StatusChip status={detail.status} /></dd></div>
				{#if detail.cut_leave}<div><dt>Jatah cuti</dt><dd>Memotong 1 hari</dd></div>{/if}
				{#if detail.overtime_start}
					<div class="wide">
						<dt>Lembur</dt>
						<dd>{time(detail.overtime_start)} sampai {time(detail.overtime_end)}{detail.overtime_end ? `, ${duration(minutesBetween(detail.overtime_start, detail.overtime_end))}` : ''}</dd>
					</div>
				{/if}
			</dl>
			<div class="alasan-box">
				<span>Alasan</span>
				<p>{detail.reason}</p>
			</div>
			{#if detail.attachment}
				<button class="btn sm attach-btn" type="button" onclick={() => fileService.downloadAttachment(detail!.attachment)}>
					<Paperclip size={15} strokeWidth={1.75} />Unduh lampiran ({detail.attachment})
				</button>
			{/if}
			<hr class="divider" />
			<h3 class="steps-title">Tahap persetujuan</h3>
			<ApprovalSteps id={detail.id} submittedBy={detail.submitted_by_name} />
			<div class="actions end">
				<button class="btn" type="button" onclick={() => (detailOpen = false)}>Tutup</button>
				{#if detail.status === 'pending'}
					<button class="btn danger-outline" type="button" disabled={act.busy} onclick={() => askCancel(detail!)}>Batalkan pengajuan</button>
				{/if}
			</div>
		</div>
	{/if}
</Dialog>

<ConfirmDialog
	bind:open={cancelOpen}
	title="Batalkan pengajuan?"
	message="Apakah Anda yakin ingin membatalkan pengajuan ini?"
	description="Pengajuan yang dibatalkan tidak akan diproses oleh atasan maupun HRD. Anda tetap dapat membuat pengajuan baru kapan saja."
	details={cancelTarget
		? [
				{ label: 'Jenis', value: label(cancelTarget) },
				{ label: 'Tanggal', value: dateLong(cancelTarget.work_date) },
				{ label: 'Alasan', value: cancelTarget.reason, wide: true }
			]
		: []}
	confirmLabel="Ya, batalkan"
	cancelLabel="Kembali"
	busyLabel="Membatalkan…"
	busy={act.busy}
	onconfirm={confirmCancel}
/>

<style>
	.modal-pills {
		margin-bottom: 0;
	}

	.notice {
		margin-bottom: 12px;
	}

	.upload-box {
		position: relative;
		display: flex;
		align-items: center;
		gap: 10px;
		min-height: 50px;
		padding: 12px 14px;
		border: 1.5px solid var(--line);
		border-radius: var(--radius);
		background: var(--mist);
		color: var(--label);
		font-size: 13px;
		font-weight: 500;
		cursor: pointer;
	}

	.upload-box:hover {
		border-color: #b9c3d3;
	}

	.upload-box input[type='file'] {
		position: absolute;
		inset: 0;
		opacity: 0;
		cursor: pointer;
	}

	.info-box {
		padding: 10px 12px;
		border-radius: var(--radius);
		background: var(--blue-soft);
		color: var(--blue-ink);
		font-size: 12px;
		font-weight: 500;
	}

	.detail-body {
		display: grid;
		gap: 14px;
	}

	.facts {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 12px 16px;
		margin: 0;
	}

	.facts > div {
		display: grid;
		gap: 3px;
	}

	.facts .wide {
		grid-column: 1 / -1;
	}

	dt {
		font-size: 12px;
		color: var(--muted);
	}

	dd {
		margin: 0;
		font-size: 14px;
		font-weight: 600;
	}

	.alasan-box {
		display: grid;
		gap: 4px;
		padding: 10px 12px;
		border-radius: var(--radius);
		background: var(--mist);
	}

	.alasan-box span {
		font-size: 12px;
		color: var(--muted);
	}

	.alasan-box p {
		font-size: 14px;
		font-weight: 500;
	}

	.attach-btn {
		justify-self: start;
	}

	.steps-title {
		margin: 0;
		font-size: 14px;
		font-weight: 800;
	}
</style>
