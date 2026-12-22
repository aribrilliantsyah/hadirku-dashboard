<script lang="ts">
	import { api, get, download } from '#lib/api.js';
	import { session } from '#lib/session.svelte.js';
	import { Resource, Action } from '#lib/resource.svelte.js';
	import { PagedList, pageSizes, type Page } from '#lib/paged.svelte.js';
	import { dateShort, dateTime, duration, thisMonth, monthLabel, cutoffPeriod } from '#lib/format.js';
	import type { Recap, Report, EmployeeBalance, Summary, Office } from '#lib/types.js';
	import Avatar from '#lib/components/Avatar.svelte';
	import NoAccess from '#lib/components/NoAccess.svelte';
	import SearchBox from '#lib/components/SearchBox.svelte';
	import Pagination from '#lib/components/Pagination.svelte';
	import PagedState from '#lib/components/PagedState.svelte';
	import { Download, FileSpreadsheet, Search, ArrowDown, ArrowUp } from '@lucide/svelte';

	let month = $state(thisMonth());
	let year = $derived(Number(month.slice(0, 4)));

	// One report snapshot per period gives everyone's recap (the recap endpoint is
	// per person); the snapshot is also what Excel exports. The API finds it by period.
	const office = new Resource(() => get<Office>('/office'));
	let period = $derived(office.data ? cutoffPeriod(month, office.data.cutoff_day) : null);
	let current = $state<{ report: Report; data: Recap } | null>(null);
	let loadingCurrent = $state(false);
	let currentError = $state<string | null>(null);
	const make = new Action();

	async function open(p: { start: string; end: string }) {
		loadingCurrent = true;
		currentError = null;
		try {
			const found = await get<Page<Report>>(`/reports?start_date=${p.start}&end_date=${p.end}&limit=1`);
			const report = found.items[0];
			current = report ? { report, data: (await get<{ data: Recap }>(`/reports/${report.id}`)).data } : null;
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

	const saved = new PagedList<Report>('/reports', { year: '' }, 'r');
	saved.track();

	async function generate() {
		const ok = await make.run(
			() => api<{ id: number }>('POST', '/reports', { month, title: `Rekap ${monthLabel(month)}` }),
			'Rekap dibuat ulang dari data terbaru.'
		);
		if (ok && period) await Promise.all([open(period), saved.reload()]);
	}

	// Remaining annual leave for everyone in the recap, read 100 at a time.
	let leave = $state(new Map<number, number>());
	$effect(() => {
		const y = year;
		get<Page<EmployeeBalance>>(`/leave-balances?year=${y}&limit=100`)
			.then(async (first) => {
				const all = [...first.items];
				while (all.length < first.total) all.push(...(await get<Page<EmployeeBalance>>(`/leave-balances?year=${y}&limit=100&offset=${all.length}`)).items);
				leave = new Map(all.map((b) => [b.user_id, b.remaining]));
			})
			.catch(() => (leave = new Map()));
	});

	const rate = (s: Summary) => (s.working_days ? Math.round(((s.working_days - s.unexcused) / s.working_days) * 100) : 100);

	// The snapshot is already in memory, so its table sorts, searches and pages here.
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
	let shown = $derived(sorted.slice((Math.min(pageNo, pages) - 1) * size, Math.min(pageNo, pages) * size));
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
		['late', 'Terlambat'],
		['unexcused', 'Tanpa keterangan'],
		['annual_leave', 'Cuti'],
		['sick', 'Sakit'],
		['wfh', 'WFH'],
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
			<p>{period ? `Periode ${dateShort(period.start)} sampai ${dateShort(period.end)} ${period.end.slice(0, 4)}` : 'Rekap mengikuti tanggal cut-off kantor'}</p>
		</div>
		<div class="actions">
			<label>
				<span class="sr-only">Bulan rekap</span>
				<input class="month" type="month" bind:value={month} max={thisMonth()} />
			</label>
			<button class="btn" type="button" disabled={make.busy || !period} onclick={generate}>
				<FileSpreadsheet size={16} />{make.busy ? 'Membuat…' : current ? 'Buat ulang rekap' : 'Buat rekap'}
			</button>
			{#if current}
				<button class="btn primary" type="button" onclick={() => download(`/reports/${current!.report.id}/export`, `rekap-${month}.xlsx`)}>
					<Download size={16} />Unduh Excel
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
			<p class="muted small stamp">
				Dibuat {dateTime(current.report.generated_at)} oleh {current.report.generated_by_name}. Data setelahnya masuk saat rekap dibuat ulang.
			</p>
			<div class="toolbar">
				<label class="search">
					<span class="sr-only">Cari karyawan di rekap</span>
					<Search size={16} aria-hidden="true" />
					<input type="search" bind:value={query} placeholder="Cari nama karyawan" />
				</label>
			</div>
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
							<tr><td colspan="11" class="empty">{query ? `Tidak ada karyawan bernama “${query}”.` : 'Tidak ada karyawan di periode ini.'}</td></tr>
						{/each}
					</tbody>
				</table>
				{#if sorted.length}
					<nav class="pager" aria-label="Halaman rekap">
						<span class="muted">{((Math.min(pageNo, pages) - 1) * size + 1).toLocaleString('id-ID')} sampai {Math.min(sorted.length, Math.min(pageNo, pages) * size).toLocaleString('id-ID')} dari {sorted.length.toLocaleString('id-ID')} karyawan</span>
						<span class="actions">
							<button class="btn sm" type="button" disabled={pageNo <= 1} onclick={() => pageNo--}>Sebelumnya</button>
							<span class="muted">Halaman {Math.min(pageNo, pages)} dari {pages}</span>
							<button class="btn sm" type="button" disabled={pageNo >= pages} onclick={() => pageNo++}>Berikutnya</button>
							<select aria-label="Per halaman" bind:value={size}>
								{#each pageSizes as s (s)}<option value={s}>{s} per halaman</option>{/each}
							</select>
						</span>
					</nav>
				{/if}
			</div>
	{:else if period}
			<div class="empty card">
				<strong>Belum ada rekap {monthLabel(month)}.</strong>
				Buat rekap untuk mengambil data seluruh karyawan di periode ini. Rekap yang sama bisa diunduh sebagai Excel.
			</div>
	{/if}

	<section class="history">
		<div class="history-head">
			<h2>Laporan tersimpan</h2>
			<div class="toolbar">
				<SearchBox list={saved} label="Cari laporan" placeholder="Cari judul laporan" />
				<label class="filter">
					<span>Tahun</span>
					<input type="number" min="2000" max="9999" placeholder="Semua" value={saved.filters.year} onchange={(e) => saved.setFilter('year', e.currentTarget.value)} />
				</label>
			</div>
		</div>
		<div class="table-wrap">
			<PagedState list={saved} what="laporan">
				{#snippet empty()}
					<p class="empty"><strong>Belum ada laporan tersimpan.</strong> Laporan muncul di sini setelah rekap dibuat.</p>
				{/snippet}
				<table>
					<thead><tr><th>Judul</th><th>Periode</th><th>Dibuat</th><th><span class="sr-only">Aksi</span></th></tr></thead>
					<tbody>
						{#each saved.items as r (r.id)}
							<tr>
								<td><strong>{r.title}</strong></td>
								<td>{dateShort(r.start_date)} sampai {dateShort(r.end_date)} {r.end_date.slice(0, 4)}</td>
								<td class="muted">{dateTime(r.generated_at)}, {r.generated_by_name}</td>
								<td class="num"><button class="link" type="button" onclick={() => download(`/reports/${r.id}/export`, `laporan-${r.id}.xlsx`)}>Unduh Excel</button></td>
							</tr>
						{/each}
					</tbody>
				</table>
				<Pagination list={saved} noun="laporan" />
			</PagedState>
		</div>
	</section>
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

	.loading {
		padding: 24px 0;
		font-size: 13px;
	}

	.history {
		margin-top: 24px;
	}

	.history-head {
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
		gap: 12px;
		flex-wrap: wrap;
		margin-bottom: 4px;
	}

	.history h2 {
		font-size: 15px;
		font-weight: 800;
		margin-bottom: 12px;
	}

	.history .filter input {
		min-width: 0;
		width: 110px;
	}

	.search {
		position: relative;
		display: flex;
		align-items: center;
		flex: 1 1 240px;
		max-width: 340px;
		color: var(--muted);
	}

	.search :global(svg) {
		position: absolute;
		left: 12px;
		pointer-events: none;
	}

	.search input {
		padding-left: 36px;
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

	.pager {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		flex-wrap: wrap;
		padding: 10px 14px;
		border-top: 1px solid var(--line);
		font-size: 13px;
	}

	.pager select {
		width: auto;
		min-height: 30px;
		padding: 2px 8px;
	}
</style>
