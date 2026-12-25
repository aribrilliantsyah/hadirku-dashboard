<script lang="ts">
	import { attendanceService, officeService, reportService } from '#lib/services/index.js';
	import { session } from '#lib/state/session.svelte.js';
	import { Action, Resource } from '#lib/state/resource.svelte.js';
	import { PagedList } from '#lib/state/paged.svelte.js';
	import {
		cutoffPeriod,
		dateShort,
		dateTime,
		duration,
		monthLabel,
		monthShortLabel,
		thisMonth
	} from '#lib/utils/format.js';
	import type { Recap, Report, Summary } from '#lib/types/index.js';
	import Avatar from '#lib/components/ui/Avatar.svelte';
	import NoAccess from '#lib/components/ui/NoAccess.svelte';
	import PagedState from '#lib/components/ui/PagedState.svelte';
	import Pagination from '#lib/components/ui/Pagination.svelte';
	import SearchBox from '#lib/components/ui/SearchBox.svelte';
	import { ArrowDown, ArrowUp, Calendar, ChartColumn, Download, FileText, Search } from '#lib/components/ui/icons.js';

	let month = $state(thisMonth());
	let year = $derived(Number(month.slice(0, 4)));
	let monthShort = $derived(monthShortLabel(month));

	const office = new Resource(() => officeService.getOffice());
	let period = $derived(office.data ? cutoffPeriod(month, office.data.cutoff_day) : null);
	let current = $state<{ report: Report; data: Recap } | null>(null);
	let loadingCurrent = $state(false);
	let currentError = $state<string | null>(null);
	const make = new Action();

	async function open(p: { start: string; end: string }) {
		loadingCurrent = true;
		currentError = null;
		try {
			current = await reportService.findByPeriod(p.start, p.end);
		} catch (e) {
			currentError = e instanceof Error ? e.message : String(e);
		} finally {
			loadingCurrent = false;
		}
	}

	$effect(() => {
		current = null;
		if (period) open(period);
	});

	const saved = new PagedList<Report>(reportService.endpoint, { year: '' }, 'r');
	saved.track();

	async function generate() {
		const ok = await make.run(
			() => reportService.generate({ month, title: `Rekap ${monthLabel(month)}` }),
			'Rekap dibuat ulang dari data terbaru.'
		);
		if (ok && period) await Promise.all([open(period), saved.reload()]);
	}

	let leave = $state(new Map<number, number>());
	$effect(() => {
		const y = year;
		attendanceService
			.getAllLeaveBalances(y)
			.then((map) => (leave = map))
			.catch(() => (leave = new Map()));
	});

	const rate = (s: Summary) => (s.working_days ? Math.round(((s.working_days - s.unexcused) / s.working_days) * 100) : 100);

	let periodStats = $derived.by(() => {
		const list = current?.data.summary ?? [];
		if (!list.length) return null;
		const workdays = Math.max(...list.map((s) => s.working_days));
		const totalWork = list.reduce((a, s) => a + s.working_days, 0);
		const totalUnexcused = list.reduce((a, s) => a + s.unexcused, 0);
		const avgRate = totalWork ? Math.round(((totalWork - totalUnexcused) / totalWork) * 100) : 100;
		const totalLate = list.reduce((a, s) => a + s.late, 0);
		const totalOt = list.reduce((a, s) => a + s.overtime_minutes, 0);
		const totalLeave = list.reduce((a, s) => a + s.annual_leave, 0);
		return { workdays, avgRate, totalLate, totalOt, totalLeave };
	});

	let dailyLate = $derived.by(() => {
		const details = current?.data.details ?? [];
		const map = new Map<string, number>();
		for (const d of details) {
			if (!d.workday) continue;
			map.set(d.work_date, (map.get(d.work_date) ?? 0) + (d.late_minutes > 0 ? 1 : 0));
		}
		const bars = [...map.entries()]
			.sort(([a], [b]) => a.localeCompare(b))
			.map(([date, count]) => ({ date, day: String(Number(date.slice(8, 10))), count }));
		const max = Math.max(1, ...bars.map((b) => b.count));
		const peakCount = Math.max(0, ...bars.map((b) => b.count));
		const peaks = peakCount > 0 ? bars.filter((b) => b.count === peakCount).map((b) => dateShort(b.date)) : [];
		return { bars, max, peakCount, peaks };
	});

	// Client-side sort, search, and pagination over the loaded snapshot
	type Col = 'name' | 'working_days' | 'present' | 'late' | 'unexcused' | 'annual_leave' | 'sick' | 'wfh' | 'overtime_minutes' | 'rate';
	let sortBy = $state<Col>('unexcused');
	let desc = $state(true);
	let query = $state('');
	let pageNo = $state(1);
	let size = $state(20);

	const value = (s: Summary, c: Col) => (c === 'rate' ? rate(s) : c === 'name' ? s.name : s[c]);
	let filtered = $derived(
		(current?.data.summary ?? []).filter((s) => s.name.toLowerCase().includes(query.trim().toLowerCase()))
	);
	let sorted = $derived(
		[...filtered].sort((a, b) => {
			const x = value(a, sortBy);
			const y = value(b, sortBy);
			const order = typeof x === 'string' ? x.localeCompare(y as string, 'id') : x - (y as number);
			return (desc ? -order : order) || a.name.localeCompare(b.name, 'id');
		})
	);
	let pages = $derived(Math.max(1, Math.ceil(sorted.length / size)));
	let safePage = $derived(Math.min(pageNo, pages));
	let shown = $derived(sorted.slice((safePage - 1) * size, safePage * size));

	const clientPager = {
		get page() {
			return safePage;
		},
		set page(v: number) {
			pageNo = v;
		},
		get pages() {
			return pages;
		},
		get total() {
			return sorted.length;
		},
		get from() {
			return sorted.length ? (safePage - 1) * size + 1 : 0;
		},
		get to() {
			return Math.min(sorted.length, safePage * size);
		},
		get size() {
			return size;
		},
		setSize(next: number) {
			size = next;
			pageNo = 1;
		}
	};

	$effect(() => {
		query;
		size;
		current;
		pageNo = 1;
	});

	function sortOn(c: Col) {
		if (sortBy === c) desc = !desc;
		else {
			sortBy = c;
			desc = c !== 'name';
		}
	}

	const cols: [Col, string][] = [
		['working_days', 'Hari kerja'],
		['present', 'Hadir'],
		['wfh', 'WFH'],
		['late', 'Terlambat'],
		['unexcused', 'Tanpa ket.'],
		['annual_leave', 'Cuti'],
		['sick', 'Sakit'],
		['overtime_minutes', 'Lembur']
	];
</script>

{#snippet head(c: Col, label: string, num = true)}
	<th class={{ num }} aria-sort={sortBy === c ? (desc ? 'descending' : 'ascending') : 'none'}>
		<button type="button" class="sort" onclick={() => sortOn(c)}>
			{label}
			{#if sortBy === c}{#if desc}<ArrowDown size={12} />{:else}<ArrowUp size={12} />{/if}{/if}
		</button>
	</th>
{/snippet}

{#if !session.manager}
	<NoAccess who="HRD dan admin" />
{:else}
	<div class="page-head">
		<div>
			<h1>Rekap & laporan</h1>
			<p>
				{period
					? `Periode ${dateShort(period.start)} sampai ${dateShort(period.end)} ${period.end.slice(0, 4)}${office.data ? `, cut-off tanggal ${office.data.cutoff_day}` : ''}`
					: 'Rekap mengikuti tanggal cut-off kantor'}
			</p>
		</div>
		<div class="head-controls">
			{#if current}
				<label class="search-head">
					<span class="sr-only">Cari karyawan di rekap</span>
					<Search size={15} strokeWidth={1.75} aria-hidden="true" />
					<input type="search" bind:value={query} placeholder="Cari nama karyawan" />
				</label>
			{/if}
			<label class="month-chip" aria-label="Bulan rekap">
				<Calendar size={14} strokeWidth={1.75} aria-hidden="true" />
				<span>{monthShort}</span>
				<input type="month" bind:value={month} max={thisMonth()} />
			</label>
			<button class={['btn', { primary: !current }]} type="button" disabled={make.busy || !period} onclick={generate}>
				{make.busy ? 'Membuat…' : current ? 'Buat ulang rekap' : 'Buat rekap'}
			</button>
			{#if current}
				<button class="btn primary" type="button" onclick={() => reportService.exportExcel(current!.report.id, `rekap-${month}.xlsx`)}>
					<Download size={16} strokeWidth={1.75} />Unduh Excel
				</button>
			{/if}
		</div>
	</div>

	{#if make.error}<div class="notice error" role="alert">{make.error}</div>{/if}
	{#if make.done}<div class="notice info" role="status">{make.done}</div>{/if}

	{#if currentError}
		<div class="notice error" role="alert">
			<div><strong>Gagal memuat rekap.</strong> {currentError}</div>
			<button class="btn sm" type="button" onclick={() => period && open(period)}>Coba lagi</button>
		</div>
	{:else if loadingCurrent && !current}
		<p class="muted loading">Memuat rekap {monthLabel(month)}…</p>
	{:else if current}
		{#if periodStats}
			<div class="analytics">
				<section class="card chart-card">
					<div class="card-head">
						<h2>Karyawan terlambat per hari kerja</h2>
						<span class="muted small">jumlah orang</span>
					</div>
					{#if dailyLate.bars.length}
						<div class="bars" role="img" aria-label="Grafik jumlah karyawan terlambat per hari kerja">
							{#each dailyLate.bars as b (b.date)}
								<div class="bar-col" title="{dateShort(b.date)}: {b.count} terlambat">
									<div class="bar-track">
										<span
											class={['bar-fill', { peak: dailyLate.peakCount > 0 && b.count === dailyLate.peakCount }]}
											style:height="{b.count === 0 ? 6 : Math.max(12, Math.round((b.count / dailyLate.max) * 100))}%"
										></span>
									</div>
									<span class="bar-day">{b.day}</span>
								</div>
							{/each}
						</div>
						<p class="muted small">
							{#if dailyLate.peaks.length}
								Puncak {dailyLate.peaks.slice(0, 3).join(' dan ')} ({dailyLate.peakCount} orang).
							{:else}
								Tidak ada keterlambatan tercatat di periode ini.
							{/if}
							Dibuat {dateTime(current.report.generated_at)} oleh {current.report.generated_by_name}.
						</p>
					{:else}
						<p class="muted small">Rincian harian belum tersedia pada snapshot ini.</p>
					{/if}
				</section>

				<section class="card summary-card">
					<h2>Ringkasan periode</h2>
					<div class="kv-list">
						<div class="kv"><span>Hari kerja</span><strong>{periodStats.workdays}</strong></div>
						<div class="kv"><span>Kehadiran</span><strong>{periodStats.avgRate}%</strong></div>
						<div class="kv"><span>Terlambat</span><strong>{periodStats.totalLate} kali</strong></div>
						<div class="kv"><span>Lembur disetujui</span><strong>{periodStats.totalOt ? duration(periodStats.totalOt) : '0 jam'}</strong></div>
						<div class="kv"><span>Cuti terpakai</span><strong>{periodStats.totalLeave} hari</strong></div>
					</div>
				</section>
			</div>
		{/if}

		<div class="table-wrap">
			<table>
				<thead>
					<tr>
						{@render head('name', 'Karyawan', false)}
						{#each cols as [c, l] (c)}{@render head(c, l)}{/each}
						<th class="num">Jatah cuti</th>
						{@render head('rate', 'Kehadiran')}
					</tr>
				</thead>
				<tbody>
					{#each shown as s (s.user_id)}
						<tr>
							<td><div class="person"><Avatar name={s.name} /><strong>{s.name}</strong></div></td>
							<td class="num">{s.working_days}</td>
							<td class="num">{s.present}</td>
							<td class="num">{s.wfh}</td>
							<td class={['num', { warn: s.late > 0 && s.late <= 3, alert: s.late > 3, muted: s.late === 0 }]}>{s.late}</td>
							<td class={['num', { alert: s.unexcused > 0, muted: s.unexcused === 0 }]}>{s.unexcused}</td>
							<td class="num">{s.annual_leave}</td>
							<td class="num">{s.sick}</td>
							<td class="num">{s.overtime_minutes ? duration(s.overtime_minutes) : '-'}</td>
							<td class="num">{leave.get(s.user_id) ?? '-'}</td>
							<td class="num"><strong>{rate(s)}%</strong></td>
						</tr>
					{:else}
						<tr><td colspan="11" class="empty">{query ? `Tidak ada karyawan bernama “${query}”.` : 'Tidak ada karyawan di periode ini.'}</td></tr>
					{/each}
				</tbody>
			</table>
			<Pagination list={clientPager} noun="karyawan" />
		</div>
	{:else if period}
		<div class="card empty-recap">
			<div class="icon-wrap" aria-hidden="true">
				<ChartColumn size={22} strokeWidth={1.75} />
			</div>
			<h2>Belum ada rekap {monthLabel(month)}</h2>
			<p class="muted">
				Buat rekap untuk mengambil data seluruh karyawan di periode ini. Rekap yang sama bisa diunduh sebagai Excel.
			</p>
			<button class="btn primary" type="button" disabled={make.busy} onclick={generate}>
				{make.busy ? 'Membuat…' : `Buat rekap ${monthLabel(month)}`}
			</button>
		</div>
	{/if}

	<section class="card history">
		<div class="history-head">
			<h2>Laporan tersimpan</h2>
			<div class="history-controls">
				<SearchBox list={saved} compact label="Cari laporan" placeholder="Cari judul laporan" />
				<input
					class="year-input"
					type="number"
					min="2000"
					max="9999"
					aria-label="Filter tahun"
					placeholder="Tahun"
					value={saved.filters.year}
					onchange={(e) => saved.setFilter('year', e.currentTarget.value)}
				/>
			</div>
		</div>
		<PagedState list={saved} what="laporan">
			{#snippet empty()}
				<p class="empty"><strong>Belum ada laporan tersimpan.</strong> Laporan muncul di sini setelah rekap dibuat.</p>
			{/snippet}
			<ul class="report-list">
				{#each saved.items as r (r.id)}
					<li>
						<FileText size={18} strokeWidth={1.75} aria-hidden="true" />
						<div class="r-info">
							<strong>{r.title}</strong>
							<span>{dateShort(r.start_date)} sampai {dateShort(r.end_date)} {r.end_date.slice(0, 4)}, dibuat {r.generated_by_name}</span>
						</div>
						<button class="link excel-link" type="button" onclick={() => reportService.exportExcel(r.id, `laporan-${r.id}.xlsx`)}>
							<Download size={14} strokeWidth={2} />Excel
						</button>
					</li>
				{/each}
			</ul>
			<div class="history-pager">
				<Pagination list={saved} noun="laporan" />
			</div>
		</PagedState>
	</section>
{/if}

<style>
	.notice {
		margin-bottom: 12px;
	}

	.search-head {
		position: relative;
		display: inline-flex;
		align-items: center;
		width: 240px;
		max-width: 100%;
		color: var(--muted);
	}

	.search-head :global(svg) {
		position: absolute;
		left: 12px;
		pointer-events: none;
	}

	.search-head input {
		min-height: 40px;
		padding: 8px 12px 8px 36px;
		border-width: 1px;
		border-radius: var(--radius);
		font-size: 13px;
		font-weight: 400;
	}

	.analytics {
		display: grid;
		grid-template-columns: minmax(0, 2.75fr) minmax(260px, 300px);
		gap: 16px;
		margin-bottom: 16px;
		align-items: stretch;
	}

	.chart-card {
		display: grid;
		gap: 10px;
	}

	.bars {
		display: flex;
		align-items: flex-end;
		gap: 8px;
		height: 128px;
		overflow-x: auto;
		padding-top: 8px;
	}

	.bar-col {
		display: grid;
		justify-items: center;
		gap: 4px;
		flex: 1 0 18px;
		max-width: 28px;
		height: 100%;
		grid-template-rows: 1fr auto;
	}

	.bar-track {
		width: 18px;
		height: 100%;
		display: flex;
		align-items: flex-end;
	}

	.bar-fill {
		width: 100%;
		border-radius: 6px 6px 2px 2px;
		background: var(--blue);
	}

	.bar-fill.peak {
		background: var(--late);
	}

	.bar-day {
		font-size: 11px;
		font-weight: 500;
		color: var(--muted);
		font-variant-numeric: tabular-nums;
	}

	.summary-card {
		display: grid;
		align-content: start;
		gap: 10px;
	}

	.kv-list {
		display: grid;
		gap: 9px;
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
		font-variant-numeric: tabular-nums;
	}

	td.warn {
		color: var(--late);
		font-weight: 600;
	}

	td.alert {
		color: var(--error);
		font-weight: 700;
	}

	.loading {
		padding: 24px 0;
		font-size: 13px;
	}

	.empty-recap {
		display: grid;
		justify-items: center;
		text-align: center;
		gap: 12px;
		padding: 40px 32px;
	}

	.empty-recap .icon-wrap {
		display: grid;
		place-items: center;
		width: 48px;
		height: 48px;
		border-radius: var(--radius-full);
		background: var(--blue-soft);
		color: var(--blue);
	}

	.empty-recap h2 {
		font-size: 17px;
		font-weight: 800;
	}

	.empty-recap p {
		max-width: 460px;
		font-size: 13px;
	}

	.history {
		margin-top: 16px;
		display: grid;
		gap: 12px;
	}

	.history-head {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 12px;
		flex-wrap: wrap;
	}

	.history-controls {
		display: flex;
		align-items: center;
		gap: 8px;
		flex-wrap: wrap;
	}

	.year-input {
		width: 100px;
		min-height: 40px;
		padding: 6px 12px;
		border-width: 1px;
		border-radius: var(--radius);
		font-size: 13px;
	}

	.report-list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
	}

	.report-list li {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 10px 0;
		border-top: 1px solid var(--line);
	}

	.report-list li:first-child {
		border-top: 0;
		padding-top: 0;
	}

	.report-list li > :global(svg) {
		flex: none;
		color: var(--label);
	}

	.r-info {
		flex: 1;
		min-width: 0;
	}

	.r-info strong {
		display: block;
		font-size: 13px;
		font-weight: 700;
	}

	.r-info span {
		display: block;
		font-size: 11px;
		color: var(--muted);
	}

	.excel-link {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		font-size: 12px;
		white-space: nowrap;
	}

	.history-pager {
		margin: 0 -16px -16px;
		overflow: hidden;
		border-radius: 0 0 var(--radius) var(--radius);
	}

	.sort {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		border: 0;
		background: none;
		padding: 0;
		font: inherit;
		color: inherit;
		cursor: pointer;
	}

	.sort:hover {
		color: var(--ink);
	}

	@media (max-width: 980px) {
		.analytics {
			grid-template-columns: 1fr;
		}
	}
</style>
