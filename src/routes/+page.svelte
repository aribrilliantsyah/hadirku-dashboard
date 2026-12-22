<script lang="ts">
	import { api, get } from '#lib/api.js';
	import { session } from '#lib/session.svelte.js';
	import { Resource, Action } from '#lib/resource.svelte.js';
	import { time, dateLong, dateShort, todayISO } from '#lib/format.js';
	import type { Attendance, NamedSubmission, Office, AbsenceType } from '#lib/types.js';
	import Loaded from '#lib/components/Loaded.svelte';
	import Workday from '#lib/components/Workday.svelte';
	import StatusChip from '#lib/components/StatusChip.svelte';
	import { LogIn, LogOut, MapPin } from '@lucide/svelte';

	const data = new Resource(async () => {
		const [today, office, submissions, balance, types] = await Promise.all([
			get<{ attendance: Attendance | null }>('/attendance/today'),
			get<Office>('/office'),
			get<NamedSubmission[]>('/submissions'),
			get<{ year: number; remaining: number }>('/leave-balance'),
			get<AbsenceType[]>('/absence-types')
		]);
		return {
			attendance: today.attendance,
			office,
			mine: submissions.filter((s) => s.user_id === session.me?.id).slice(0, 5),
			balance,
			types: new Map(types.map((t) => [t.id, t.name]))
		};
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

	const kindLabel = (s: NamedSubmission, types: Map<number, string>) =>
		s.kind === 'overtime' ? 'Lembur' : (types.get(s.absence_type_id ?? 0) ?? 'Izin');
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
				<Workday starts={d.office.starts} ends={d.office.ends} checkIn={a?.check_in ?? null} checkOut={a?.check_out ?? null} onBlue {now} />
				{#if a && a.late_minutes > 0}<p class="late">Terlambat {a.late_minutes} menit</p>{/if}
			</div>
			<div class="act">
				{#if !a}
					{#if session.me?.can_wfh}
						<div class="mode" role="radiogroup" aria-label="Lokasi kerja">
							<label><input type="radio" bind:group={mode} value="wfo" /> Kantor</label>
							<label><input type="radio" bind:group={mode} value="wfh" /> Rumah</label>
						</div>
					{/if}
					<button class="btn" type="button" disabled={clock.busy} onclick={checkIn}>
						<LogIn size={18} />{clock.busy ? 'Membaca lokasi…' : 'Absen masuk'}
					</button>
				{:else if !a.check_out}
					<button class="btn" type="button" disabled={clock.busy} onclick={checkOut}>
						<LogOut size={18} />{clock.busy ? 'Membaca lokasi…' : 'Absen pulang'}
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
					<a href="/pengajuan">Semua</a>
				</div>
				{#if d.mine.length}
					<div class="table-wrap">
						<table>
							<thead><tr><th>Jenis</th><th>Tanggal</th><th>Diajukan oleh</th><th>Status</th></tr></thead>
							<tbody>
								{#each d.mine as s (s.id)}
									<tr>
										<td>{kindLabel(s, d.types)}</td>
										<td>{dateShort(s.work_date)}</td>
										<td>{s.submitted_by === s.user_id ? 'Sendiri' : s.submitted_by_name}</td>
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
		font-size: 13px;
		opacity: 0.85;
	}

	.times strong {
		font-size: 36px;
		font-weight: 800;
		line-height: 1.1;
		font-variant-numeric: tabular-nums;
	}

	.times .dim strong {
		opacity: 0.55;
	}

	.late {
		margin-top: 6px;
		font-size: 12px;
		font-weight: 700;
	}

	.act {
		display: grid;
		gap: 8px;
		justify-items: end;
	}

	.act .btn {
		border-color: var(--white);
		color: var(--blue);
	}

	.mode {
		display: flex;
		gap: 12px;
		font-size: 13px;
		font-weight: 600;
	}

	.mode input {
		width: auto;
		min-height: 0;
		accent-color: var(--white);
	}

	.done {
		font-weight: 700;
	}

	.notice {
		margin-bottom: 16px;
	}

	.cols {
		display: grid;
		grid-template-columns: minmax(0, 2.6fr) minmax(240px, 1fr);
		gap: 16px;
		align-items: start;
	}

	.big {
		margin: 8px 0 6px;
		color: var(--muted);
	}

	.big strong {
		font-size: 36px;
		font-weight: 800;
		color: var(--blue);
		margin-right: 4px;
	}

	@media (max-width: 1000px) {
		.today {
			grid-template-columns: 1fr;
			gap: 14px;
		}

		.act {
			justify-items: start;
		}

		.cols {
			grid-template-columns: 1fr;
		}
	}
</style>
