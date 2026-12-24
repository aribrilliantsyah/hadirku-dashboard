<script lang="ts">
	import { get } from '#lib/api.js';
	import { session } from '#lib/session.svelte.js';
	import { Resource } from '#lib/resource.svelte.js';
	import { PagedList, type Page } from '#lib/paged.svelte.js';
	import { time, todayISO, dateLong } from '#lib/format.js';
	import type { TeamMember, Office, NamedSubmission, StateCounts } from '#lib/types.js';
	import Avatar from '#lib/components/Avatar.svelte';
	import StatusChip from '#lib/components/StatusChip.svelte';
	import Workday from '#lib/components/Workday.svelte';
	import NoAccess from '#lib/components/NoAccess.svelte';
	import SearchBox from '#lib/components/SearchBox.svelte';
	import Pagination from '#lib/components/Pagination.svelte';
	import PagedState from '#lib/components/PagedState.svelte';

	const today = todayISO();
	const list = new PagedList<TeamMember, { counts: StateCounts }>('/team', { state: '', sort: 'followup' });
	list.track();
	// Today's approved overtime is at most one per member, so one page of 100 covers a team.
	const side = new Resource(async () => {
		const [office, overtime] = await Promise.all([
			get<Office>('/office'),
			get<Page<NamedSubmission>>(`/submissions?scope=filed&kind=overtime&status=approved&from=${today}&to=${today}&limit=100`)
		]);
		return { office, overtime: new Map(overtime.items.map((s) => [s.user_id, s])) };
	});

	const overtimeState = (s: NamedSubmission) =>
		s.overtime_end ? 'Selesai' : s.overtime_start ? `Mulai ${time(s.overtime_start)}` : 'Disetujui';
	const chip = { missing: 'absen', late: 'terlambat', present: 'hadir', leave: 'izin' } as const;
	const tone = { missing: 'missing', late: 'late', present: 'blue', leave: 'idle' } as const;
	let counts = $derived(list.extra?.counts);
	const filters: [string, string, keyof StateCounts | 'attended'][] = [
		['', 'Semua', 'everyone'],
		['missing', 'Tanpa keterangan', 'missing'],
		['late', 'Terlambat', 'late'],
		['attended', 'Sudah masuk', 'attended'],
		['leave', 'Izin', 'leave']
	];
	const count = (c: StateCounts, k: keyof StateCounts | 'attended') => (k === 'attended' ? c.present + c.late : c[k]);
</script>

{#if !session.leads}
	<NoAccess who="atasan yang punya anggota tim" />
{:else}
	<div class="page-head">
		<div>
			<h1>Tim saya</h1>
			<p>{dateLong(today)}. Anggota langsung Anda; lembur mereka Anda ajukan dari Lembur tim.</p>
		</div>
		<div class="head-controls">
			<SearchBox {list} compact label="Cari anggota tim" placeholder="Cari nama atau username" />
			<a class="btn primary" href="/tim/lembur?ajukan=1">Ajukan lembur</a>
		</div>
	</div>

	{#if counts && !list.q}
		<p class="summary">
			<strong>{(counts.present + counts.late).toLocaleString('id-ID')}</strong> dari {counts.everyone.toLocaleString('id-ID')} anggota sudah masuk{#if counts.late} · {counts.late} terlambat{/if}{#if counts.leave} · {counts.leave} izin{/if}{#if counts.missing} · <span class="warn">{counts.missing} tanpa keterangan</span>{/if}
		</p>
	{/if}

	<div class="filter-bar">
		<div class="pills" role="group" aria-label="Status hari ini">
			{#each filters as [v, l, k] (v)}
				<button
					type="button"
					class={{ 'pill-missing': v === 'missing' }}
					aria-pressed={list.filters.state === v}
					onclick={() => list.setFilter('state', v)}
				>
					{l}{#if counts}<span class="count">{count(counts, k).toLocaleString('id-ID')}</span>{/if}
				</button>
			{/each}
		</div>
		<div class="toolbar compact-sort">
			<label class="filter">
				<span>Urutkan</span>
				<select value={list.filters.sort} onchange={(e) => list.setFilter('sort', e.currentTarget.value)}>
					<option value="followup">Perlu ditindaklanjuti dulu</option>
					<option value="name">Nama</option>
				</select>
			</label>
		</div>
	</div>

	<div class="table-wrap">
		<PagedState {list} what="anggota tim">
			{#snippet empty()}
				<p class="empty"><strong>Belum ada anggota tim langsung.</strong> Admin mengatur atasan langsung dari halaman Pengguna & atasan.</p>
			{/snippet}
			<table>
				<thead>
					<tr><th>Anggota</th><th>Masuk</th><th>Pulang</th><th class="bar">Jam kerja</th><th>Lembur hari ini</th><th>Status</th><th><span class="sr-only">Aksi</span></th></tr>
				</thead>
				<tbody>
					{#each list.items as m (m.id)}
						{const ot = $derived(side.data?.overtime.get(m.id))}
						<tr>
							<td>
								<div class="person">
									<Avatar name={m.name} />
									<div>
										<strong>{m.name}</strong>
										<span>{m.username}{m.reports ? `, memimpin ${m.reports} orang` : ''}</span>
									</div>
								</div>
							</td>
							<td>{time(m.check_in)}</td>
							<td>{m.check_in ? time(m.check_out) : '--:--'}</td>
							<td class="bar">
								{#if side.data}
									<Workday starts={side.data.office.starts} ends={side.data.office.ends} checkIn={m.check_in} checkOut={m.check_out} tone={tone[m.state]} showNow={m.state === 'missing' || m.state === 'leave'} labels={false} />
								{/if}
							</td>
							<td>{#if ot}{overtimeState(ot)}{:else}<span class="muted">-</span>{/if}</td>
							<td>
								<StatusChip status={chip[m.state]} />
								{#if m.absence}<span class="muted small">{m.absence}</span>{/if}
							</td>
							<td class="row-act">
								<a class="link-act" href="/tim/lembur?ajukan=1">Ajukan lembur</a>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
			<Pagination {list} noun="anggota" />
		</PagedState>
	</div>
{/if}

<style>
	.summary {
		margin-bottom: 10px;
		font-size: 14px;
		font-weight: 600;
		color: var(--label);
	}

	.summary strong {
		color: var(--ink);
		font-weight: 800;
	}

	.summary .warn {
		color: var(--error);
		font-weight: 700;
	}

	.filter-bar {
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		gap: 12px;
		flex-wrap: wrap;
		margin-bottom: 12px;
	}

	.filter-bar .pills,
	.compact-sort {
		margin-bottom: 0;
	}

	.pills .pill-missing:not([aria-pressed='true']) {
		color: var(--error);
	}

	th.bar,
	td.bar {
		width: 24%;
		min-width: 140px;
	}

	td .small {
		margin-left: 6px;
	}

	.row-act {
		white-space: nowrap;
		text-align: right;
	}

	.link-act {
		font-size: 12px;
		font-weight: 700;
	}
</style>
