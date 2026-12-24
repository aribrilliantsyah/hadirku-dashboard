<script lang="ts">
	import { api, get } from '#lib/api.js';
	import { session } from '#lib/session.svelte.js';
	import { Resource, Action } from '#lib/resource.svelte.js';
	import { time, dateLong, dateShort, todayISO, initials } from '#lib/format.js';
	import type { Page } from '#lib/paged.svelte.js';
	import type { Attendance, NamedSubmission, Office } from '#lib/types.js';
	import Loaded from '#lib/components/Loaded.svelte';
	import Workday from '#lib/components/Workday.svelte';
	import StatusChip from '#lib/components/StatusChip.svelte';
	import { LogIn, LogOut, MapPin } from '@lucide/svelte';

	const data = new Resource(async () => {
		const [today, office, mine, balance] = await Promise.all([
			get<{ attendance: Attendance | null }>('/attendance/today'),
			get<Office>('/office'),
			get<Page<NamedSubmission>>('/submissions?scope=mine&limit=5'),
			get<{ year: number; remaining: number }>('/leave-balance')
		]);
		return { attendance: today.attendance, office, mine: mine.items, balance };
	});

	let now = $state(Date.now());
	$effect(() => {
		const t = setInterval(() => (now = Date.now()), 30_000);
		return () => clearInterval(t);
	});

	// Clocking in from the dashboard: WFH when the account allows it, otherwise
	// WFO at the browser's location (the API checks the office radius).
	const clock = new Action();
	function position(): Promise<{ latitude: number; longitude: number }> {
		return new Promise((resolve, reject) => {
			if (!navigator.geolocation) return reject(new Error('Browser ini tidak bisa membaca lokasi.'));
			navigator.geolocation.getCurrentPosition(
				(p) => resolve({ latitude: p.coords.latitude, longitude: p.coords.longitude }),
				() => reject(new Error('Izinkan akses lokasi di browser untuk absen.')),
				{ enableHighAccuracy: true, timeout: 15000 }
			);
		});
	}
	let mode = $state<'wfo' | 'wfh'>('wfo');
	async function checkIn() {
		await clock.run(async () => {
			await api('POST', '/attendance/check-in', { mode, ...(await position()) });
			await data.reload();
		});
	}
	async function checkOut() {
		await clock.run(async () => {
			await api('POST', '/attendance/check-out', await position());
			await data.reload();
		});
	}

	const kindLabel = (s: NamedSubmission) => (s.kind === 'overtime' ? 'Lembur' : (s.absence_type_name ?? 'Izin'));
	const stageChipTone = (status: NamedSubmission['status']) =>
		status === 'approved' ? 'done' : status === 'pending' ? 'wait' : status === 'rejected' ? 'bad' : 'off';
	let stageLabel = $derived(
		session.topManager
			? `${initials(session.me?.name ?? 'HR')} HRD`
			: session.me?.supervisor_name
				? `${initials(session.me.supervisor_name)} · HRD`
				: 'HRD'
	);
	let leaveNote = $derived(
		!session.me
			? ''
			: session.topManager
				? 'Anda HRD tanpa atasan, jadi Anda menyetujui pengajuan Anda sendiri.'
				: session.me?.supervisor_name
					? `Cuti disetujui bertahap mulai dari ${session.me!.supervisor_name}, lalu HRD.`
					: 'Cuti Anda langsung menunggu persetujuan HRD.'
	);
</script>

<div class="page-head">
	<div>
		<h1>Halo, {session.me?.name}</h1>
		<p>{dateLong(todayISO())}</p>
	</div>
	<a class="btn" href="/pengajuan?ajukan=1">Ajukan izin</a>
</div>

<Loaded resource={data} what="beranda">
	{#if data.data}
		{const d = $derived(data.data)}
		{const a = $derived(d.attendance)}
		<section class="today" aria-label="Presensi hari ini">
			<div class="times">
				<div>
					<span>Masuk</span>
					<strong>{time(a?.check_in)}</strong>
				</div>
				<div class={{ dim: !a?.check_out }}>
					<span>Pulang</span>
					<strong>{time(a?.check_out)}</strong>
				</div>
			</div>
			<div class="bar">
				<Workday starts={d.office.starts} ends={d.office.ends} checkIn={a?.check_in ?? null} checkOut={a?.check_out ?? null} onBlue showNow={!a} {now} />
				{#if a && a.late_minutes > 0}<p class="late">Terlambat {a.late_minutes} menit</p>{/if}
			</div>
			<div class="act">
				{#if !a}
					{#if session.me?.can_wfh}
						<div class="mode" role="radiogroup" aria-label="Lokasi kerja">
							<button type="button" role="radio" aria-checked={mode === 'wfo'} onclick={() => (mode = 'wfo')}>Kantor (WFO)</button>
							<button type="button" role="radio" aria-checked={mode === 'wfh'} onclick={() => (mode = 'wfh')}>Rumah (WFH)</button>
						</div>
					{/if}
					<button class="btn cta" type="button" disabled={clock.busy} onclick={checkIn}>
						<LogIn size={16} strokeWidth={2} />{clock.busy ? 'Membaca lokasi…' : 'Absen masuk'}
					</button>
				{:else if !a.check_out}
					<button class="btn cta" type="button" disabled={clock.busy} onclick={checkOut}>
						<LogOut size={16} strokeWidth={2} />{clock.busy ? 'Membaca lokasi…' : 'Absen pulang'}
					</button>
				{:else}
					<p class="done">Selesai hari ini</p>
				{/if}
			</div>
		</section>
		{#if clock.error}
			<div class="notice error" role="alert"><MapPin size={18} />{clock.error}</div>
		{/if}

		<div class="cols">
			<section class="card">
				<div class="card-head">
					<h2>Pengajuan saya</h2>
					<a class="all-link" href="/pengajuan">Semua</a>
				</div>
				{#if d.mine.length}
					<div class="table-wrap">
						<table>
							<thead><tr><th>Jenis</th><th>Tanggal</th><th>Tahap persetujuan</th><th>Status</th></tr></thead>
							<tbody>
								{#each d.mine as s (s.id)}
									<tr>
										<td>{kindLabel(s)}</td>
										<td>{dateShort(s.work_date)}</td>
										<td>
											<span class="stage-chips">
												<span class="stage-pill {stageChipTone(s.status)}">{stageLabel}</span>
											</span>
										</td>
										<td><StatusChip status={s.status} /></td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				{:else}
					<p class="empty"><strong>Belum ada pengajuan.</strong>Izin sakit atau cuti diajukan dari tombol Ajukan izin.</p>
				{/if}
			</section>

			<section class="card leave">
				<h2>Jatah cuti {d.balance.year}</h2>
				<p class="big"><strong>{d.balance.remaining}</strong> dari {d.office.annual_leave} hari</p>
				<p class="muted small">{leaveNote}</p>
			</section>
		</div>
	{/if}
</Loaded>

<style>
	.today {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: center;
		gap: 28px;
		padding: 18px 22px;
		border-radius: var(--r-lg);
		background: var(--blue);
		color: var(--white);
		margin-bottom: 16px;
	}

	.times {
		display: flex;
		gap: 28px;
	}

	.times span {
		display: block;
		font-size: 12px;
		font-weight: 500;
		color: #d6e2fc;
	}

	.times strong {
		font-size: 36px;
		font-weight: 800;
		line-height: 1.1;
		font-variant-numeric: tabular-nums;
	}

	.times .dim strong {
		opacity: 0.5;
	}

	.late {
		margin-top: 6px;
		font-size: 12px;
		font-weight: 700;
	}

	.act {
		display: flex;
		align-items: center;
		gap: 12px;
		flex-wrap: wrap;
		justify-content: flex-end;
	}

	.act .cta {
		min-height: 40px;
		padding: 0 16px;
		border-color: var(--white);
		background: var(--white);
		color: var(--blue);
		font-weight: 800;
	}

	.act .cta:hover {
		background: #f5f8ff;
	}

	.mode {
		display: inline-flex;
		gap: 4px;
		padding: 4px;
		border-radius: var(--r);
		background: var(--blue-ink);
	}

	.mode button {
		border: 0;
		border-radius: 7px;
		padding: 6px 10px;
		background: transparent;
		color: var(--white);
		font: inherit;
		font-size: 12px;
		font-weight: 600;
		cursor: pointer;
		white-space: nowrap;
	}

	.mode button[aria-checked='true'] {
		background: var(--white);
		color: var(--blue-ink);
		font-weight: 700;
	}

	.done {
		font-weight: 700;
	}

	.notice {
		margin-bottom: 16px;
	}

	.all-link {
		font-size: 12px;
		font-weight: 700;
	}

	.cols {
		display: grid;
		grid-template-columns: minmax(0, 2.75fr) minmax(260px, 300px);
		gap: 16px;
		align-items: start;
	}

	.big {
		display: flex;
		align-items: baseline;
		gap: 6px;
		margin: 8px 0 8px;
		font-size: 15px;
		font-weight: 500;
		color: var(--muted);
	}

	.big strong {
		font-size: 36px;
		font-weight: 800;
		line-height: 1.1;
		color: var(--blue);
	}

	@media (max-width: 1000px) {
		.today {
			grid-template-columns: 1fr;
			gap: 14px;
		}

		.act {
			justify-content: flex-start;
		}

		.cols {
			grid-template-columns: 1fr;
		}
	}
</style>
