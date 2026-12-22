<script lang="ts">
	import { get } from '#lib/api.js';
	import { session } from '#lib/session.svelte.js';
	import { Resource } from '#lib/resource.svelte.js';
	import { time, todayISO, dateLong } from '#lib/format.js';
	import type { MonitorRow, Office } from '#lib/types.js';
	import Loaded from '#lib/components/Loaded.svelte';
	import Avatar from '#lib/components/Avatar.svelte';
	import StatusChip from '#lib/components/StatusChip.svelte';
	import Workday from '#lib/components/Workday.svelte';
	import NoAccess from '#lib/components/NoAccess.svelte';
	import { Search } from '@lucide/svelte';

	let day = $state(todayISO());
	const office = new Resource(() => get<Office>('/office'));
	const rows = new Resource(() => get<MonitorRow[]>(`/attendance/monitor?date=${day}`));
	$effect(() => {
		day;
		rows.reload();
	});

	type Filter = 'missing' | 'late' | 'present' | 'leave' | 'all';
	let filter = $state<Filter>('all');
	let query = $state('');

	function status(r: MonitorRow) {
		if (r.absence) return 'izin';
		if (!r.check_in) return 'absen';
		return r.late_minutes > 0 ? 'terlambat' : 'hadir';
	}
	let all = $derived(rows.data ?? []);
	let groups = $derived({
		missing: all.filter((r) => status(r) === 'absen'),
		late: all.filter((r) => status(r) === 'terlambat'),
		present: all.filter((r) => r.check_in),
		leave: all.filter((r) => r.absence)
	});
	let shown = $derived(
		(filter === 'all' ? all : groups[filter]).filter((r) => r.name.toLowerCase().includes(query.trim().toLowerCase()))
	);
	// Who to follow up first: no word at all, then late arrivals.
	const rank: Record<string, number> = { absen: 0, terlambat: 1, izin: 2, hadir: 3 };
	let ordered = $derived([...shown].sort((a, b) => rank[status(a)] - rank[status(b)] || a.name.localeCompare(b.name)));
	let isToday = $derived(day === todayISO());
</script>

{#if !session.manager}
	<NoAccess who="HRD dan admin" />
{:else}
	<div class="page-head">
		<div>
			<h1>Kehadiran {isToday ? 'hari ini' : ''}</h1>
			<p>{dateLong(day)}. Karyawan tanpa keterangan ada di urutan teratas.</p>
		</div>
		<div class="actions">
			<label class="search">
				<Search size={16} />
				<span class="sr-only">Cari karyawan</span>
				<input type="search" placeholder="Cari nama" bind:value={query} />
			</label>
			<label>
				<span class="sr-only">Tanggal</span>
				<input class="date" type="date" bind:value={day} max={todayISO()} />
			</label>
		</div>
	</div>

	<Loaded resource={rows} what="kehadiran">
		<div class="tally" role="group" aria-label="Saring status">
			<button type="button" class="t-missing" aria-pressed={filter === 'missing'} onclick={() => (filter = filter === 'missing' ? 'all' : 'missing')}>
				<strong>{groups.missing.length}</strong>tanpa keterangan
			</button>
			<button type="button" aria-pressed={filter === 'late'} onclick={() => (filter = filter === 'late' ? 'all' : 'late')}>
				<strong>{groups.late.length}</strong>terlambat
			</button>
			<button type="button" aria-pressed={filter === 'present'} onclick={() => (filter = filter === 'present' ? 'all' : 'present')}>
				<strong>{groups.present.length}</strong>sudah masuk
			</button>
			<button type="button" aria-pressed={filter === 'leave'} onclick={() => (filter = filter === 'leave' ? 'all' : 'leave')}>
				<strong>{groups.leave.length}</strong>izin
			</button>
			<span class="of">dari {all.length} karyawan</span>
		</div>

		{#if ordered.length}
			<div class="table-wrap">
				<table>
					<thead>
						<tr><th>Karyawan</th><th>Atasan langsung</th><th>Mode</th><th>Masuk</th><th>Pulang</th><th class="bar">Jam kerja</th><th>Status</th></tr>
					</thead>
					<tbody>
						{#each ordered as r (r.user_id)}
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
									<StatusChip status={status(r)} />
									{#if r.absence}<span class="muted small">{r.absence}</span>{:else if r.late_minutes}<span class="muted small">{r.late_minutes} mnt</span>{/if}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{:else}
			<p class="empty card">
				<strong>{all.length ? 'Tidak ada yang cocok.' : 'Belum ada karyawan aktif.'}</strong>
				{all.length ? 'Ubah pencarian atau pilih status lain.' : 'Tambahkan akun karyawan di menu Pengguna & atasan.'}
			</p>
		{/if}
	</Loaded>
{/if}

<style>
	.search {
		position: relative;
		display: flex;
		align-items: center;
		color: var(--muted);
	}

	.search :global(svg) {
		position: absolute;
		left: 10px;
	}

	.search input {
		min-height: 36px;
		padding-left: 32px;
		width: 220px;
	}

	.date {
		min-height: 36px;
		width: auto;
	}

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
