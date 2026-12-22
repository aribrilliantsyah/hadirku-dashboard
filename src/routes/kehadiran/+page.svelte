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
	const tally: [string, string, keyof StateCounts][] = [
		['missing', 'tanpa keterangan', 'missing'],
		['late', 'terlambat', 'late'],
		['present', 'tepat waktu', 'present'],
		['leave', 'izin', 'leave']
	];
</script>

{#if !session.manager}
	<NoAccess who="HRD dan admin" />
{:else}
	<div class="page-head">
		<div>
			<h1>Kehadiran {isToday ? 'hari ini' : ''}</h1>
			<p>{dateLong(day)}. Status dihitung dari semua karyawan aktif.</p>
		</div>
	</div>

	<div class="tally" role="group" aria-label="Saring status">
		{#each tally as [v, l, k] (v)}
			<button type="button" class={{ 't-missing': v === 'missing' }} aria-pressed={list.filters.state === v} onclick={() => list.setFilter('state', list.filters.state === v ? '' : v)}>
				<strong>{counts ? counts[k].toLocaleString('id-ID') : '…'}</strong>{l}
			</button>
		{/each}
		{#if counts}<span class="of">dari {counts.everyone.toLocaleString('id-ID')} karyawan{list.q ? ` bernama “${list.q}”` : ''}</span>{/if}
	</div>

	<div class="toolbar">
		<SearchBox {list} label="Cari karyawan" placeholder="Cari nama karyawan atau atasan" />
		<label class="filter">
			<span>Tanggal</span>
			<input type="date" value={day} max={todayISO()} onchange={(e) => list.setFilter('date', e.currentTarget.value || todayISO())} />
		</label>
		<label class="filter">
			<span>Urutkan</span>
			<select value={list.filters.sort} onchange={(e) => list.setFilter('sort', e.currentTarget.value)}>
				<option value="followup">Perlu ditindaklanjuti dulu</option>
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
						<tr><th>Karyawan</th><th>Atasan langsung</th><th>Mode</th><th>Masuk</th><th>Pulang</th><th class="bar">Jam kerja</th><th>Status</th></tr>
					</thead>
					<tbody>
						{#each list.items as r (r.user_id)}
							<tr>
								<td><div class="person"><Avatar name={r.name} /><strong>{r.name}</strong></div></td>
								<td>{r.supervisor_name ?? 'Tidak ada'}</td>
								<td>{r.mode ? r.mode.toUpperCase() : '-'}</td>
								<td>{time(r.check_in)}</td>
								<td>{r.check_in ? time(r.check_out) : '--:--'}</td>
								<td class="bar">
									{#if office.data}
										<Workday starts={office.data.starts} ends={office.data.ends} checkIn={r.check_in} checkOut={r.check_out} labels={false} />
									{/if}
								</td>
								<td>
									<StatusChip status={chip[r.state]} />
									{#if r.absence}<span class="muted small">{r.absence}</span>{:else if r.late_minutes}<span class="muted small">{r.late_minutes} mnt</span>{/if}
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
	.tally {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		align-items: center;
		margin-bottom: 12px;
	}

	.tally button {
		display: inline-flex;
		align-items: baseline;
		gap: 6px;
		min-height: 36px;
		padding: 0 12px;
		border: 1px solid var(--line);
		border-radius: var(--r);
		background: var(--white);
		font: inherit;
		font-size: 13px;
		color: var(--muted);
		cursor: pointer;
	}

	.tally strong {
		font-size: 17px;
		color: var(--ink);
	}

	.tally .t-missing strong {
		color: var(--error);
	}

	.tally button[aria-pressed='true'] {
		border-color: var(--blue);
		background: var(--blue-soft);
	}

	.of {
		color: var(--muted);
		font-size: 13px;
	}

	th.bar,
	td.bar {
		width: 22%;
		min-width: 130px;
	}

	td .small {
		margin-left: 6px;
	}
</style>
