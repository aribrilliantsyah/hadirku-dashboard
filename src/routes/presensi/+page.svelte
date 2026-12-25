<script lang="ts">
	import { attendanceService, officeService } from '#lib/services/index.js';
	import { Resource } from '#lib/state/resource.svelte.js';
	import {
		dateShort,
		dateWeekday,
		duration,
		minutesBetween,
		monthLabel,
		monthShortLabel,
		thisMonth,
		time
	} from '#lib/utils/format.js';
	import type { RecapDay } from '#lib/types/index.js';
	import Loaded from '#lib/components/ui/Loaded.svelte';
	import StatusChip from '#lib/components/ui/StatusChip.svelte';
	import Workday from '#lib/components/domain/Workday.svelte';
	import { Calendar } from '#lib/components/ui/icons.js';

	let month = $state(thisMonth());
	let monthShort = $derived(monthShortLabel(month));

	const office = new Resource(() => officeService.getOffice());
	const recap = new Resource(() => attendanceService.getRecap(month));
	$effect(() => {
		month;
		recap.reload();
	});

	let show = $state<'all' | 'absen' | 'terlambat' | 'izin' | 'lembur'>('all');
	let allDays = $derived([...(recap.data?.details ?? [])].reverse());
	let days = $derived(
		show === 'all' ? allDays : allDays.filter((d) => (show === 'lembur' ? overtime(d) > 0 : dayStatus(d) === show))
	);
	let summary = $derived(recap.data?.summary[0]);
	let period = $derived(
		allDays.length ? `Periode ${dateShort(allDays.at(-1)!.work_date)} sampai ${dateShort(allDays[0].work_date)}` : ''
	);

	function dayStatus(d: RecapDay) {
		if (d.absence) return 'izin';
		if (d.check_in) return d.late_minutes > 0 ? 'terlambat' : 'hadir';
		return d.workday ? 'absen' : 'libur';
	}
	const overtime = (d: RecapDay) => minutesBetween(d.overtime_start, d.overtime_end);
	const workdayTone = (d: RecapDay) => {
		const st = dayStatus(d);
		return st === 'terlambat' ? 'late' : st === 'absen' ? 'missing' : st === 'hadir' ? 'blue' : 'idle';
	};
</script>

<div class="page-head">
	<div>
		<h1>Presensi saya</h1>
		<p>{period || 'Rekap mengikuti tanggal cut-off kantor'}</p>
	</div>
	<div class="head-controls">
		<label class="month-chip" aria-label="Bulan rekap">
			<Calendar size={14} strokeWidth={1.75} aria-hidden="true" />
			<span>{monthShort}</span>
			<input type="month" bind:value={month} max={thisMonth()} />
		</label>
	</div>
</div>

<Loaded resource={recap} what="presensi">
	{#if summary}
		<dl class="stats">
			<div><dt>Hadir</dt><dd>{summary.present} hari</dd></div>
			<div><dt>Terlambat</dt><dd>{summary.late} kali</dd></div>
			<div><dt>WFH</dt><dd>{summary.wfh} hari</dd></div>
			<div><dt>Lembur</dt><dd>{duration(summary.overtime_minutes)}</dd></div>
		</dl>
	{/if}

	{#if allDays.length}
		<div class="pills" role="group" aria-label="Saring hari">
			{#each [['all', 'Semua hari'], ['absen', 'Tanpa keterangan'], ['terlambat', 'Terlambat'], ['izin', 'Izin'], ['lembur', 'Lembur']] as [v, l] (v)}
				<button type="button" aria-pressed={show === v} onclick={() => (show = v as typeof show)}>{l}</button>
			{/each}
		</div>
	{/if}

	{#if days.length}
		<div class="table-wrap">
			<table>
				<thead>
					<tr><th>Tanggal</th><th>Mode</th><th>Masuk</th><th>Pulang</th><th class="bar">Jam kerja</th><th>Lembur</th><th>Status</th></tr>
				</thead>
				<tbody>
					{#each days as d (d.work_date)}
						<tr>
							<td class="nowrap">{dateWeekday(d.work_date)}</td>
							<td class="nowrap">{d.mode ? d.mode.toUpperCase() : '-'}</td>
							<td class="mono">{d.check_in ? time(d.check_in) : '-'}</td>
							<td class="mono">{d.check_in ? time(d.check_out) : '-'}</td>
							<td class="bar">
								{#if office.data}
									<Workday starts={office.data.starts} ends={office.data.ends} checkIn={d.check_in} checkOut={d.check_out} tone={workdayTone(d)} labels={false} />
								{/if}
							</td>
							<td class="mono">{overtime(d) ? duration(overtime(d)) : '-'}</td>
							<td class="nowrap">
								<StatusChip status={dayStatus(d)} />
								{#if d.absence}<span class="muted small">{d.absence}</span>{/if}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{:else if allDays.length}
		<p class="empty card">
			<strong>Tidak ada hari dengan status ini di {monthLabel(month)}.</strong>
			<button class="link" type="button" onclick={() => (show = 'all')}>Tampilkan semua hari</button>
		</p>
	{:else}
		<p class="empty card">
			<strong>Belum ada data di {monthLabel(month)}.</strong>
			Hari kerja muncul di sini setelah tanggal mulai kerja Anda.
		</p>
	{/if}
</Loaded>

<style>
	.stats {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		margin: 0 0 16px;
		background: var(--white);
		border: 1px solid var(--line);
		border-radius: var(--radius);
		overflow: hidden;
	}

	.stats div {
		padding: 12px 16px;
	}

	.stats div + div {
		border-left: 1px solid var(--line);
	}

	dt {
		font-size: 12px;
		font-weight: 500;
		color: var(--muted);
	}

	dd {
		margin: 0;
		font-size: 22px;
		font-weight: 800;
		line-height: 1.25;
	}

	th.bar,
	td.bar {
		width: 28%;
		min-width: 140px;
	}

	td .small {
		margin-left: 6px;
	}

	@media (max-width: 720px) {
		.stats {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}

		.stats div:nth-child(3) {
			border-left: 0;
		}

		.stats div:nth-child(n + 3) {
			border-top: 1px solid var(--line);
		}
	}
</style>
