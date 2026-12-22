<script lang="ts">
	import { page } from '$app/state';
	import { api, get, upload, download } from '#lib/api.js';
	import { session } from '#lib/session.svelte.js';
	import { Resource, Action } from '#lib/resource.svelte.js';
	import { PagedList } from '#lib/paged.svelte.js';
	import { dateShort, dateLong, todayISO, duration, minutesBetween, time } from '#lib/format.js';
	import type { NamedSubmission, AbsenceType } from '#lib/types.js';
	import StatusChip from '#lib/components/StatusChip.svelte';
	import Dialog from '#lib/components/Dialog.svelte';
	import ApprovalSteps from '#lib/components/ApprovalSteps.svelte';
	import SearchBox from '#lib/components/SearchBox.svelte';
	import Pagination from '#lib/components/Pagination.svelte';
	import PagedState from '#lib/components/PagedState.svelte';
	import { Paperclip } from '@lucide/svelte';

	const list = new PagedList<NamedSubmission>('/submissions?scope=mine', { kind: '', status: '', from: '', to: '', sort: 'newest' });
	list.track();
	const data = new Resource(async () => {
		const [types, balance] = await Promise.all([get<AbsenceType[]>('/absence-types'), get<{ remaining: number }>('/leave-balance')]);
		return { types, balance: balance.remaining };
	});

	const label = (s: NamedSubmission) => (s.kind === 'overtime' ? 'Lembur' : (s.absence_type_name ?? 'Izin'));

	// Overtime is filed by the direct supervisor unless you lead a team or have no supervisor.
	let ownOvertime = $derived(!session.me?.supervisor_id || session.leads);

	// New request
	let formOpen = $state(page.url.searchParams.has('ajukan'));
	let kind = $state<'absence' | 'overtime'>('absence');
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
			const attachment = file ? await upload(file) : '';
			await api('POST', '/submissions', {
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

	// Detail and actions
	let detail = $state<NamedSubmission | null>(null);
	let detailOpen = $state(false);
	const act = new Action();

	async function cancel(s: NamedSubmission) {
		if (!confirm(`Batalkan pengajuan ${label(s).toLowerCase()} tanggal ${dateShort(s.work_date)}?`)) return;
		if (await act.run(() => api('POST', `/submissions/${s.id}/decision`, { status: 'cancelled' }), 'Pengajuan dibatalkan.')) {
			detailOpen = false;
			list.reload();
		}
	}
	async function overtime(s: NamedSubmission, step: 'start' | 'end') {
		const path = step === 'start' ? '/overtime/start' : `/overtime/${s.id}/end`;
		if (await act.run(() => api('POST', path), step === 'start' ? 'Lembur dimulai.' : 'Lembur selesai.')) list.reload();
	}
</script>

<div class="page-head">
	<div>
		<h1>Pengajuan saya</h1>
		<p>
			Izin diajukan sendiri. Lembur diajukan atasan langsung{ownOvertime ? ', atau sendiri karena Anda tidak punya atasan atau memimpin tim' : ''}.
		</p>
	</div>
	<button class="btn primary" type="button" onclick={() => (formOpen = true)}>Ajukan izin</button>
</div>

{#if act.error}<div class="notice error" role="alert">{act.error}</div>{/if}
{#if act.done || submit.done}<div class="notice info" role="status">{act.done ?? submit.done}</div>{/if}

<div class="toolbar">
	<SearchBox {list} label="Cari pengajuan" placeholder="Cari alasan atau jenis izin" />
	<label class="filter">
		<span>Jenis</span>
		<select value={list.filters.kind} onchange={(e) => list.setFilter('kind', e.currentTarget.value)}>
			<option value="">Semua</option>
			<option value="absence">Izin</option>
			<option value="overtime">Lembur</option>
		</select>
	</label>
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
		<span>Dari tanggal</span>
		<input type="date" value={list.filters.from} onchange={(e) => list.setFilter('from', e.currentTarget.value)} />
	</label>
	<label class="filter">
		<span>Sampai tanggal</span>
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
					<tr><th>Jenis</th><th>Tanggal</th><th>Diajukan oleh</th><th>Alasan</th><th>Status</th><th><span class="sr-only">Aksi</span></th></tr>
				</thead>
				<tbody>
					{#each list.items as s (s.id)}
						<tr>
							<td>{label(s)}</td>
							<td>{dateShort(s.work_date)}</td>
							<td>{s.submitted_by === s.user_id ? 'Sendiri' : s.submitted_by_name}</td>
							<td class="reason">{s.reason}</td>
							<td><StatusChip status={s.status} /></td>
							<td class="row-act">
								{#if s.kind === 'overtime' && s.status === "approved" && s.work_date === todayISO() && !s.overtime_start}
									<button class="link" type="button" disabled={act.busy} onclick={() => overtime(s, 'start')}>Mulai lembur</button>
								{:else if s.kind === 'overtime' && s.overtime_start && !s.overtime_end}
									<button class="link" type="button" disabled={act.busy} onclick={() => overtime(s, 'end')}>Akhiri lembur</button>
								{/if}
								{#if s.status === 'pending'}
									<button class="link danger" type="button" disabled={act.busy} onclick={() => cancel(s)}>Batalkan</button>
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

<Dialog bind:open={formOpen} title={kind === 'overtime' ? 'Ajukan lembur' : 'Ajukan izin'}>
	<form class="stack" onsubmit={send}>
		{#if ownOvertime}
			<div class="pills" role="radiogroup" aria-label="Jenis pengajuan">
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
				<input type="file" accept="image/jpeg,image/png,application/pdf" onchange={(e) => (file = e.currentTarget.files?.[0] ?? null)} />
				<span class="hint">Surat dokter atau bukti lain. JPEG, PNG, atau PDF, maksimal 8 MB.</span>
			</label>
		{/if}
		<p class="muted small">{leaveHint} {flowHint}</p>
		<div class="actions end">
			<button class="btn" type="button" onclick={() => (formOpen = false)}>Batal</button>
			<button class="btn primary" type="submit" disabled={submit.busy}>{submit.busy ? 'Mengirim…' : 'Kirim pengajuan'}</button>
		</div>
	</form>
</Dialog>

<Dialog bind:open={detailOpen} title="Detail pengajuan">
	{#if detail}
		<dl class="facts">
			<div><dt>Jenis</dt><dd>{label(detail)}</dd></div>
			<div><dt>Tanggal</dt><dd>{dateLong(detail.work_date)}</dd></div>
			<div><dt>Status</dt><dd><StatusChip status={detail.status} /></dd></div>
			{#if detail.cut_leave}<div><dt>Jatah cuti</dt><dd>Memotong 1 hari</dd></div>{/if}
			{#if detail.overtime_start}
				<div>
					<dt>Lembur</dt>
					<dd>{time(detail.overtime_start)} sampai {time(detail.overtime_end)}{detail.overtime_end ? `, ${duration(minutesBetween(detail.overtime_start, detail.overtime_end))}` : ''}</dd>
				</div>
			{/if}
			<div class="wide"><dt>Alasan</dt><dd>{detail.reason}</dd></div>
		</dl>
		{#if detail.attachment}
			<button class="btn sm" type="button" onclick={() => download(`/uploads/${detail!.attachment}`, 'lampiran')}>
				<Paperclip size={16} />Unduh lampiran
			</button>
		{/if}
		<h3 class="steps-title">Tahap persetujuan</h3>
		<ApprovalSteps id={detail.id} submittedBy={detail.submitted_by_name} />
		{#if detail.status === 'pending'}
			<div class="actions end">
				<button class="btn danger" type="button" disabled={act.busy} onclick={() => cancel(detail!)}>Batalkan pengajuan</button>
			</div>
		{/if}
	{/if}
</Dialog>

<style>
	.reason {
		max-width: 280px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--muted);
	}

	.row-act {
		white-space: nowrap;
		text-align: right;
	}

	.row-act .link + .link {
		margin-left: 12px;
	}

	.notice {
		margin-bottom: 12px;
	}

	.end {
		justify-content: flex-end;
	}

	.facts {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 10px 16px;
		margin: 0 0 14px;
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
		font-weight: 600;
	}

	.steps-title {
		margin: 16px 0 10px;
		font-size: 14px;
		font-weight: 800;
	}
</style>
