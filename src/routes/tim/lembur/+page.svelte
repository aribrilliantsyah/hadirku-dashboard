<script lang="ts">
	import { page } from '$app/state';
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

	// Overtime the signed-in supervisor filed for direct reports.
	const list = new PagedList<NamedSubmission>('/submissions?scope=filed&kind=overtime&sort=work_date', { status: '', from: '', to: '' });
	list.track();

	let formOpen = $state(page.url.searchParams.has('ajukan'));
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
		if (!failed.length) {
			formOpen = false;
			reason = '';
		}
		list.reload();
	}

	const act = new Action();
	async function cancel(s: NamedSubmission) {
		if (!confirm(`Batalkan lembur ${s.user_name} tanggal ${dateShort(s.work_date)}?`)) return;
		if (await act.run(() => api('POST', `/submissions/${s.id}/decision`, { status: 'cancelled' }), 'Pengajuan lembur dibatalkan.')) list.reload();
	}

	let detail = $state<NamedSubmission | null>(null);
	let detailOpen = $state(false);
	let next = $derived(session.me?.supervisor_name ? `${session.me!.supervisor_name}, lalu HRD` : 'HRD');
</script>

{#if !session.leads}
	<NoAccess who="atasan yang punya anggota tim" />
{:else}
	<div class="page-head">
		<div>
			<h1>Lembur tim</h1>
			<p>Lembur anggota tim diajukan oleh Anda, lalu disetujui oleh {next}.</p>
		</div>
		<button class="btn primary" type="button" onclick={() => ((formOpen = true), (result = null))}>Ajukan lembur</button>
	</div>

	{#if result && result.ok.length}
		<div class="notice info" role="status">
			Lembur diajukan untuk {result.ok.length > 5 ? `${result.ok.slice(0, 5).join(', ')}, dan ${result.ok.length - 5} lainnya` : result.ok.join(', ')}.
		</div>
	{/if}
	{#if act.error}<div class="notice error" role="alert">{act.error}</div>{/if}
	{#if act.done}<div class="notice info" role="status">{act.done}</div>{/if}

	<div class="toolbar">
		<SearchBox {list} label="Cari lembur" placeholder="Cari nama anggota atau pekerjaan" />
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
	</div>

	<div class="table-wrap">
		<PagedState {list} what="lembur">
			{#snippet empty()}
				<p class="empty">
					<strong>Belum ada lembur yang Anda ajukan.</strong>
					Pilih anggota tim dan tanggalnya dari tombol Ajukan lembur.
				</p>
			{/snippet}
				<table>
					<thead>
						<tr><th>Anggota</th><th>Tanggal</th><th>Pekerjaan</th><th>Durasi</th><th>Status</th><th><span class="sr-only">Aksi</span></th></tr>
					</thead>
					<tbody>
						{#each list.items as s (s.id)}
							<tr>
								<td><div class="person"><Avatar name={s.user_name} /><strong>{s.user_name}</strong></div></td>
								<td>{dateShort(s.work_date)}</td>
								<td class="reason">{s.reason}</td>
								<td>
									{#if s.overtime_start && s.overtime_end}
										{duration(minutesBetween(s.overtime_start, s.overtime_end))}
									{:else if s.overtime_start}
										Mulai {time(s.overtime_start)}
									{:else}
										<span class="muted">-</span>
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

	<Dialog bind:open={formOpen} title="Ajukan lembur untuk tim">
		<form class="stack" onsubmit={send}>
			{#if result?.failed.length}
				<div class="notice error" role="alert">
					<div>
						<strong>Sebagian gagal diajukan.</strong>
						{#each result.failed as f (f)}<div>{f}</div>{/each}
					</div>
				</div>
			{/if}
			{#if formOpen}<MemberPicker bind:picked />{/if}
			<label class="field">
				Tanggal lembur
				<input type="date" bind:value={day} required />
				<span class="hint">{day ? dateLong(day) : ''}</span>
			</label>
			<label class="field">
				Pekerjaan
				<textarea bind:value={reason} required maxlength="2000" placeholder="Pekerjaan yang dikerjakan saat lembur"></textarea>
			</label>
			<p class="muted small">Satu pengajuan dibuat untuk setiap anggota. Lembur dimulai dari aplikasi mobile setelah jam pulang pada hari itu.</p>
			<div class="actions end">
				<button class="btn" type="button" onclick={() => (formOpen = false)}>Batal</button>
				<button class="btn primary" type="submit" disabled={submit.busy || !picked.size}>
					{submit.busy ? 'Mengirim…' : picked.size > 1 ? `Ajukan untuk ${picked.size} orang` : 'Ajukan lembur'}
				</button>
			</div>
		</form>
	</Dialog>

	<Dialog bind:open={detailOpen} title="Tahap persetujuan">
		{#if detail}
			<p class="muted small step-head">Lembur {detail.user_name}, {dateLong(detail.work_date)}</p>
			<ApprovalSteps id={detail.id} submittedBy={detail.submitted_by_name} />
		{/if}
	</Dialog>
{/if}

<style>
	.notice {
		margin-bottom: 12px;
	}

	.reason {
		max-width: 300px;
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

	.end {
		justify-content: flex-end;
	}

	.step-head {
		margin-bottom: 12px;
	}
</style>
