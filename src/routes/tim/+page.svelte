<script lang="ts">
	import { get } from '#lib/api.js';
	import { session } from '#lib/session.svelte.js';
	import { Resource } from '#lib/resource.svelte.js';
	import { time, todayISO, dateLong } from '#lib/format.js';
	import type { TeamMember, Office, NamedSubmission } from '#lib/types.js';
	import Loaded from '#lib/components/Loaded.svelte';
	import Avatar from '#lib/components/Avatar.svelte';
	import StatusChip from '#lib/components/StatusChip.svelte';
	import Workday from '#lib/components/Workday.svelte';
	import NoAccess from '#lib/components/NoAccess.svelte';

	const data = new Resource(async () => {
		const [team, office, submissions] = await Promise.all([
			get<TeamMember[]>('/team'),
			get<Office>('/office'),
			get<NamedSubmission[]>('/submissions')
		]);
		session.team = team;
		const today = todayISO();
		const overtime = new Map(
			submissions
				.filter((s) => s.kind === 'overtime' && s.work_date === today && s.status === 'approved')
				.map((s) => [s.user_id, s])
		);
		return { team, office, overtime };
	});

	const overtimeState = (s: NamedSubmission) =>
		s.overtime_end ? 'Selesai' : s.overtime_start ? `Mulai ${time(s.overtime_start)}` : 'Disetujui';
	function status(m: TeamMember) {
		if (m.absence) return 'izin';
		if (!m.check_in) return 'absen';
		return m.late_minutes > 0 ? 'terlambat' : 'hadir';
	}
	let counts = $derived.by(() => {
		const t = data.data?.team ?? [];
		return {
			present: t.filter((m) => m.check_in).length,
			late: t.filter((m) => m.late_minutes > 0).length,
			leave: t.filter((m) => m.absence).length,
			missing: t.filter((m) => !m.check_in && !m.absence).length
		};
	});
</script>

{#if !session.leads}
	<NoAccess who="atasan yang punya anggota tim" />
{:else}
	<div class="page-head">
		<div>
			<h1>Tim saya</h1>
			<p>{dateLong(todayISO())}. Anggota langsung Anda; lembur mereka Anda ajukan dari Lembur tim.</p>
		</div>
		<a class="btn primary" href="/tim/lembur?ajukan=1">Ajukan lembur</a>
	</div>

	<Loaded resource={data} what="tim">
		{#if data.data}
			<p class="summary">
				<strong>{counts.present}</strong> dari {data.data.team.length} sudah masuk{#if counts.late}, {counts.late} terlambat{/if}{#if counts.leave}, {counts.leave} izin{/if}{#if counts.missing}, <span class="warn">{counts.missing} tanpa keterangan</span>{/if}
			</p>
			<div class="table-wrap">
				<table>
					<thead>
						<tr><th>Anggota</th><th>Masuk</th><th>Pulang</th><th class="bar">Jam kerja</th><th>Lembur hari ini</th><th>Status</th></tr>
					</thead>
					<tbody>
						{#each data.data.team as m (m.id)}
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
									<Workday starts={data.data.office.starts} ends={data.data.office.ends} checkIn={m.check_in} checkOut={m.check_out} labels={false} />
								</td>
								<td>
									{#if data.data.overtime.has(m.id)}
										{overtimeState(data.data.overtime.get(m.id)!)}
									{:else}
										<span class="muted">-</span>
									{/if}
								</td>
								<td>
									<StatusChip status={status(m)} />
									{#if m.absence}<span class="muted small">{m.absence}</span>{/if}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}
	</Loaded>
{/if}

<style>
	.summary {
		margin-bottom: 12px;
		color: var(--muted);
	}

	.summary strong {
		color: var(--ink);
		font-size: 17px;
	}

	.summary .warn {
		color: var(--error);
		font-weight: 700;
	}

	th.bar,
	td.bar {
		width: 26%;
		min-width: 140px;
	}

	td .small {
		margin-left: 6px;
	}
</style>
