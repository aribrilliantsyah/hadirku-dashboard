<script lang="ts">
	import { get } from '#lib/api.js';
	import { session } from '#lib/session.svelte.js';
	import { Resource } from '#lib/resource.svelte.js';
	import { PagedList } from '#lib/paged.svelte.js';
	import { time, todayISO, dateLong } from '#lib/format.js';
	import type { MonitorRow, Office, StateCounts } from '#lib/types.js';
	import Avatar from '#lib/components/Avatar.svelte';
	import StatusChip from '#lib/components/StatusChip.svelte';
	import Workday from '#lib/components/Workday.svelte';
	import NoAccess from '#lib/components/NoAccess.svelte';
	import SearchBox from '#lib/components/SearchBox.svelte';
	import Pagination from '#lib/components/Pagination.svelte';
	import PagedState from '#lib/components/PagedState.svelte';

	const office = new Resource(() => get<Office>('/office'));
	// The date is a filter like the others, so it lives in the URL and resets the page.
	const list = new PagedList<MonitorRow, { counts: StateCounts }>('/attendance/monitor', { date: todayISO(), state: '', sort: 'followup' });
	list.track();
	let day = $derived(list.filters.date || todayISO());
	let isToday = $derived(day === todayISO());
	let counts = $derived(list.extra?.counts);

	const chip = { missing: 'absen', late: 'terlambat', present: 'hadir', leave: 'izin' } as const;
	const workdayTone = { missing: 'missing', late: 'late', present: 'blue', leave: 'idle' } as const;

	const filterPills: [string, string, keyof StateCounts][] = [
		['', 'Semua', 'everyone'],
		['missing', 'Tanpa keterangan', 'missing'],
		['late', 'Terlambat', 'late'],
		['present', 'Tepat waktu', 'present'],
		['leave', 'Izin', 'leave']
	];

	function toggleState(state: string) {
		list.setFilter('state', list.filters.state === state ? '' : state);
	}
</script>

{#if !session.manager}
	<NoAccess who="HRD dan admin" />
{:else}
	<div class="page-head">
		<div>
			<h1>Kehadiran {isToday ? 'hari ini' : ''}</h1>
			<p>{dateLong(day)}. Status dihitung dari semua karyawan aktif.</p>
		</div>
		<div class="head-controls">
			<SearchBox {list} compact label="Cari karyawan" placeholder="Cari nama karyawan atau atasan" />
			<input
				class="date-input"
				type="date"
				aria-label="Tanggal kehadiran"
				value={day}
				max={todayISO()}
				onchange={(e) => list.setFilter('date', e.currentTarget.value || todayISO())}
			/>
		</div>
	</div>

	<div class="summary-strip" role="group" aria-label="Ringkasan status kehadiran">
		<button type="button" class="metric" aria-pressed={list.filters.state === 'present'} onclick={() => toggleState('present')}>
			<span class="m-label">Hadir</span>
			<strong class="m-val">{counts ? (counts.present + counts.late).toLocaleString('id-ID') : '…'}</strong>
			<span class="m-sub">dari {counts ? counts.everyone.toLocaleString('id-ID') : '…'} akun aktif</span>
		</button>
		<button type="button" class="metric m-late" aria-pressed={list.filters.state === 'late'} onclick={() => toggleState('late')}>
			<span class="m-label">Terlambat</span>
			<strong class="m-val">{counts ? counts.late.toLocaleString('id-ID') : '…'}</strong>
			<span class="m-sub">masuk setelah jam kerja</span>
		</button>
		<button type="button" class="metric m-leave" aria-pressed={list.filters.state === 'leave'} onclick={() => toggleState('leave')}>
			<span class="m-label">Izin disetujui</span>
			<strong class="m-val">{counts ? counts.leave.toLocaleString('id-ID') : '…'}</strong>
			<span class="m-sub">sakit, cuti, atau izin lain</span>
		</button>
		<button type="button" class="metric m-missing" aria-pressed={list.filters.state === 'missing'} onclick={() => toggleState('missing')}>
			<span class="m-label">Tanpa keterangan</span>
			<strong class="m-val">{counts ? counts.missing.toLocaleString('id-ID') : '…'}</strong>
			<span class="m-sub">belum absen dan tidak izin</span>
		</button>
	</div>

	<div class="filter-bar">
		<div class="pills" role="group" aria-label="Saring status">
			{#each filterPills as [v, l, k] (v)}
				<button type="button" aria-pressed={list.filters.state === v} onclick={() => list.setFilter('state', v)}>
					{l}{#if counts}<span class="count">{counts[k].toLocaleString('id-ID')}</span>{/if}
				</button>
			{/each}
		</div>
		<label class="sort-inline">
			<span class="muted small">Urutan:</span>
			<select value={list.filters.sort} onchange={(e) => list.setFilter('sort', e.currentTarget.value)}>
				<option value="followup">Tanpa keterangan di atas</option>
				<option value="name">Nama</option>
				<option value="check_in">Jam masuk</option>
				<option value="late">Paling lama terlambat</option>
			</select>
		</label>
	</div>

	<div class="table-wrap">
		<PagedState {list} what="karyawan">
			{#snippet empty()}
				<p class="empty"><strong>Belum ada karyawan aktif.</strong> Tambahkan akun karyawan di menu Pengguna & atasan.</p>
			{/snippet}
			<table>
				<thead>
					<tr><th>Karyawan</th><th>Atasan</th><th>Status</th><th>Mode</th><th>Masuk</th><th>Pulang</th><th class="bar">Jam kerja</th></tr>
				</thead>
				<tbody>
					{#each list.items as r (r.user_id)}
						<tr class={{ missing: r.state === 'missing' }}>
							<td><div class="person"><Avatar name={r.name} /><strong>{r.name}</strong></div></td>
							<td class={{ muted: !r.supervisor_name }}>{r.supervisor_name ?? 'Tanpa atasan'}</td>
							<td>
								<StatusChip status={chip[r.state]} />
								{#if r.absence}<span class="muted small">{r.absence}</span>{:else if r.late_minutes}<span class="muted small">{r.late_minutes} mnt</span>{/if}
							</td>
							<td class={{ muted: !r.mode }}>{r.mode ? r.mode.toUpperCase() : '-'}</td>
							<td class={{ muted: !r.check_in }}>{r.check_in ? time(r.check_in) : '-'}</td>
							<td class={{ muted: !r.check_out }}>{r.check_in ? time(r.check_out) : '-'}</td>
							<td class="bar">
								{#if office.data}
									<Workday
										starts={office.data.starts}
										ends={office.data.ends}
										checkIn={r.check_in}
										checkOut={r.check_out}
										tone={workdayTone[r.state]}
										showNow={isToday && (r.state === 'missing' || r.state === 'leave')}
										labels={false}
									/>
								{/if}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
			<Pagination {list} noun="karyawan" />
		</PagedState>
	</div>
{/if}

<style>
	.date-input {
		width: auto;
		min-height: 34px;
		padding: 4px 10px;
		border-width: 1px;
		border-radius: var(--r-md);
		font-size: 12px;
		font-weight: 700;
	}

	.summary-strip {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		margin-bottom: 14px;
		background: var(--white);
		border: 1px solid var(--line);
		border-radius: var(--r-card);
		overflow: hidden;
	}

	.metric {
		display: grid;
		gap: 1px;
		padding: 12px 16px;
		border: 0;
		background: transparent;
		text-align: left;
		font: inherit;
		cursor: pointer;
		transition: background-color 0.12s ease;
	}

	.metric + .metric {
		border-left: 1px solid var(--line);
	}

	.metric:hover {
		background: #f8fafd;
	}

	.metric[aria-pressed='true'] {
		background: var(--blue-soft);
	}

	.m-label {
		font-size: 12px;
		font-weight: 500;
		color: var(--muted);
	}

	.m-val {
		font-size: 26px;
		font-weight: 800;
		line-height: 1.2;
		color: var(--ink);
		font-variant-numeric: tabular-nums;
	}

	.m-late .m-val {
		color: var(--late);
	}

	.m-leave .m-val {
		color: var(--label);
	}

	.m-missing .m-val {
		color: var(--error);
	}

	.m-sub {
		font-size: 11px;
		color: var(--muted);
	}

	.filter-bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		flex-wrap: wrap;
		margin-bottom: 12px;
	}

	.filter-bar .pills {
		margin-bottom: 0;
	}

	.sort-inline {
		display: inline-flex;
		align-items: center;
		gap: 6px;
	}

	.sort-inline select {
		width: auto;
		min-height: 30px;
		padding: 2px 8px;
		border-width: 1px;
		border-radius: var(--r-md);
		font-size: 12px;
		font-weight: 600;
		color: var(--label);
	}

	tr.missing td {
		background: var(--error-row);
	}

	th.bar,
	td.bar {
		width: 22%;
		min-width: 140px;
	}

	td .small {
		margin-left: 6px;
	}

	@media (max-width: 820px) {
		.summary-strip {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}

		.metric:nth-child(3) {
			border-left: 0;
		}

		.metric:nth-child(n + 3) {
			border-top: 1px solid var(--line);
		}
	}
</style>
