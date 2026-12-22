<script lang="ts">
	import { api, get, download } from '#lib/api.js';
	import { session } from '#lib/session.svelte.js';
	import { Resource, Action } from '#lib/resource.svelte.js';
	import { dateShort, dateTime, duration, thisMonth, monthLabel, cutoffPeriod } from '#lib/format.js';
	import type { Recap, Report, EmployeeBalance, Summary, Office } from '#lib/types.js';
	import Loaded from '#lib/components/Loaded.svelte';
	import Avatar from '#lib/components/Avatar.svelte';
	import NoAccess from '#lib/components/NoAccess.svelte';
	import { Download, FileSpreadsheet } from '@lucide/svelte';

	let month = $state(thisMonth());
	let year = $derived(Number(month.slice(0, 4)));

	// One report snapshot per period gives the whole team's recap (the recap
	// endpoint is per person); the snapshot is also what Excel exports.
	const reports = new Resource(() => get<Report[]>('/reports'));
	const balances = new Resource(() => get<EmployeeBalance[]>(`/leave-balances?year=${year}`));
	const office = new Resource(() => get<Office>('/office'));
	let current = $state<{ id: number; data: Recap } | null>(null);
	const make = new Action();

	let period = $derived(office.data ? cutoffPeriod(month, office.data.cutoff_day) : null);
	let periodStart = $derived(period?.start ?? '');
	let periodEnd = $derived(period?.end ?? '');

	$effect(() => {
		year;
		balances.reload();
	});
	$effect(() => {
		month;
		current = null;
	});

	let existing = $derived(
		(reports.data ?? []).find((r) => periodStart && r.start_date === periodStart && r.end_date === periodEnd)
	);
	$effect(() => {
		const r = existing;
		if (r && current?.id !== r.id) {
			get<{ data: Recap }>(`/reports/${r.id}`).then((s) => (current = { id: r.id, data: s.data }));
		}
	});

	async function generate() {
		await make.run(async () => {
			const { id } = await api<{ id: number }>('POST', '/reports', { month, title: `Rekap ${monthLabel(month)}` });
			await reports.reload();
			const s = await get<{ data: Recap }>(`/reports/${id}`);
			current = { id, data: s.data };
		}, 'Rekap dibuat ulang dari data terbaru.');
	}

	let leave = $derived(new Map((balances.data ?? []).map((b) => [b.user_id, b.remaining])));
	let rows = $derived([...(current?.data.summary ?? [])].sort((a, b) => b.unexcused - a.unexcused || b.late - a.late || a.name.localeCompare(b.name)));
	const rate = (s: Summary) => (s.working_days ? Math.round(((s.working_days - s.unexcused) / s.working_days) * 100) : 100);
</script>

{#if !session.manager}
	<NoAccess who="HRD dan admin" />
{:else}
	<div class="page-head">
		<div>
			<h1>Rekap & laporan</h1>
			<p>{periodStart ? `Periode ${dateShort(periodStart)} sampai ${dateShort(periodEnd)} ${periodEnd.slice(0, 4)}` : 'Rekap mengikuti tanggal cut-off kantor'}</p>
		</div>
		<div class="actions">
			<label>
				<span class="sr-only">Bulan rekap</span>
				<input class="month" type="month" bind:value={month} max={thisMonth()} />
			</label>
			<button class="btn" type="button" disabled={make.busy} onclick={generate}>
				<FileSpreadsheet size={16} />{make.busy ? 'Membuat…' : existing ? 'Buat ulang rekap' : 'Buat rekap'}
			</button>
			{#if current}
				<button class="btn primary" type="button" onclick={() => download(`/reports/${current!.id}/export`, `rekap-${month}.xlsx`)}>
					<Download size={16} />Unduh Excel
				</button>
			{/if}
		</div>
	</div>

	{#if make.error}<div class="notice error" role="alert">{make.error}</div>{/if}
	{#if make.done}<div class="notice info" role="status">{make.done}</div>{/if}

	<Loaded resource={reports} what="laporan">
		{#if current}
			<p class="muted small stamp">
				Dibuat {dateTime((reports.data ?? []).find((r) => r.id === current!.id)?.generated_at ?? null)}. Data setelahnya masuk saat rekap dibuat ulang.
			</p>
			<div class="table-wrap">
				<table>
					<thead>
						<tr>
							<th>Karyawan</th><th class="num">Hari kerja</th><th class="num">Hadir</th><th class="num">Terlambat</th>
							<th class="num">Tanpa keterangan</th><th class="num">Cuti</th><th class="num">Sakit</th><th class="num">WFH</th>
							<th class="num">Lembur</th><th class="num">Jatah cuti</th><th class="num">Kehadiran</th>
						</tr>
					</thead>
					<tbody>
						{#each rows as s (s.user_id)}
							<tr>
								<td><div class="person"><Avatar name={s.name} /><strong>{s.name}</strong></div></td>
								<td class="num">{s.working_days}</td>
								<td class="num">{s.present}</td>
								<td class="num">{s.late}</td>
								<td class={["num", { alert: s.unexcused > 0 }]}>{s.unexcused}</td>
								<td class="num">{s.annual_leave}</td>
								<td class="num">{s.sick}</td>
								<td class="num">{s.wfh}</td>
								<td class="num">{s.overtime_minutes ? duration(s.overtime_minutes) : '-'}</td>
								<td class="num">{leave.get(s.user_id) ?? '-'}</td>
								<td class="num"><strong>{rate(s)}%</strong></td>
							</tr>
						{:else}
							<tr><td colspan="11" class="empty">Tidak ada karyawan di periode ini.</td></tr>
						{/each}
					</tbody>
				</table>
			</div>
		{:else}
			<div class="empty card">
				<strong>Belum ada rekap {monthLabel(month)}.</strong>
				Buat rekap untuk mengambil data seluruh karyawan di periode ini. Rekap yang sama bisa diunduh sebagai Excel.
			</div>
		{/if}

		{#if (reports.data ?? []).length}
			<section class="history">
				<h2>Laporan tersimpan</h2>
				<ul>
					{#each reports.data ?? [] as r (r.id)}
						<li>
							<span><strong>{r.title}</strong> <span class="muted">{dateShort(r.start_date)} sampai {dateShort(r.end_date)}, dibuat {dateTime(r.generated_at)}</span></span>
							<button class="link" type="button" onclick={() => download(`/reports/${r.id}/export`, `laporan-${r.id}.xlsx`)}>Unduh Excel</button>
						</li>
					{/each}
				</ul>
			</section>
		{/if}
	</Loaded>
{/if}

<style>
	.month {
		min-height: 38px;
		width: auto;
	}

	.notice {
		margin-bottom: 12px;
	}

	.stamp {
		margin-bottom: 8px;
	}

	td.alert {
		color: var(--error);
		font-weight: 800;
	}

	.history {
		margin-top: 20px;
	}

	.history h2 {
		font-size: 15px;
		font-weight: 800;
		margin-bottom: 8px;
	}

	.history ul {
		list-style: none;
		margin: 0;
		padding: 0;
		background: var(--white);
		border: 1px solid var(--line);
		border-radius: var(--r-lg);
	}

	.history li {
		display: flex;
		justify-content: space-between;
		gap: 12px;
		padding: 10px 14px;
		font-size: 13px;
	}

	.history li + li {
		border-top: 1px solid var(--line);
	}
</style>
