<script lang="ts">
	import { api, get } from '#lib/api.js';
	import { session } from '#lib/session.svelte.js';
	import { Resource, Action } from '#lib/resource.svelte.js';
	import { dateLong, todayISO } from '#lib/format.js';
	import type { Office, AbsenceType, Holiday } from '#lib/types.js';
	import Loaded from '#lib/components/Loaded.svelte';
	import NoAccess from '#lib/components/NoAccess.svelte';
	import { Plus, X, Calendar } from '@lucide/svelte';

	const office = new Resource(() => get<Office>('/office'));
	const types = new Resource(() => get<AbsenceType[]>('/absence-types'));
	const holidays = new Resource(() => get<Holiday[]>('/holidays'));

	// Office form keeps an editable copy; Batalkan restores the saved values.
	let form = $state<Office | null>(null);
	$effect(() => {
		if (office.data && !form) form = { ...office.data };
	});
	let dirty = $derived(!!form && !!office.data && JSON.stringify(form) !== JSON.stringify(office.data));
	const save = new Action();
	async function saveOffice(e: SubmitEvent) {
		e.preventDefault();
		if (!form) return;
		const ok = await save.run(() => api('PUT', '/office', { ...form, radius_m: Number(form!.radius_m), annual_leave: Number(form!.annual_leave), cutoff_day: Number(form!.cutoff_day), latitude: Number(form!.latitude), longitude: Number(form!.longitude) }), 'Pengaturan kantor disimpan.');
		if (ok) {
			await office.reload();
			form = { ...office.data! };
		}
	}

	const typeAct = new Action();
	let newType = $state('');
	let newCut = $state(false);
	async function updateType(t: AbsenceType, patch: Partial<AbsenceType>) {
		if (await typeAct.run(() => api('PUT', `/absence-types/${t.id}`, { name: t.name, cut_annual_leave: t.cut_annual_leave, active: t.active, ...patch }))) types.reload();
	}
	async function addType(e: SubmitEvent) {
		e.preventDefault();
		const ok = await typeAct.run(() => api('POST', '/absence-types', { name: newType.trim(), cut_annual_leave: newCut }), 'Jenis izin ditambahkan.');
		if (ok) {
			newType = '';
			newCut = false;
			types.reload();
		}
	}

	const dayAct = new Action();
	let newDay = $state('');
	let newDayName = $state('');
	let upcoming = $derived((holidays.data ?? []).filter((h) => h.work_date >= todayISO()));
	let past = $derived((holidays.data ?? []).filter((h) => h.work_date < todayISO()));
	let showPast = $state(false);
	async function addDay(e: SubmitEvent) {
		e.preventDefault();
		const ok = await dayAct.run(() => api('PUT', `/holidays/${newDay}`, { name: newDayName.trim() }), 'Hari libur disimpan.');
		if (ok) {
			newDay = '';
			newDayName = '';
			holidays.reload();
		}
	}
	async function removeDay(h: Holiday) {
		if (!confirm(`Hapus ${h.name} (${dateLong(h.work_date)}) dari hari libur?`)) return;
		if (await dayAct.run(() => api('DELETE', `/holidays/${h.work_date}`))) holidays.reload();
	}
</script>

{#if !session.manager}
	<NoAccess who="HRD dan admin" />
{:else}
	<form onsubmit={saveOffice}>
		<div class="page-head">
			<div>
				<h1>Pengaturan kantor</h1>
				<p>Berlaku untuk semua karyawan setelah disimpan.</p>
			</div>
			<div class="actions">
				<button class="btn" type="button" disabled={!dirty || save.busy} onclick={() => (form = { ...office.data! })}>Batalkan</button>
				<button class="btn primary" type="submit" disabled={!dirty || save.busy}>{save.busy ? 'Menyimpan…' : 'Simpan perubahan'}</button>
			</div>
		</div>
		{#if save.error}<div class="notice error" role="alert">{save.error}</div>{/if}
		{#if save.done && !dirty}<div class="notice info" role="status">{save.done}</div>{/if}

		<Loaded resource={office} what="pengaturan kantor">
			{#if form}
				<div class="card sections">
					<section>
						<header><h2>Lokasi kantor</h2><p>Titik dan radius menentukan siapa yang boleh absen WFO.</p></header>
						<div class="grid-2">
							<label class="field">Nama kantor<input bind:value={form.name} required maxlength="200" /></label>
							<label class="field">Radius (meter)<input type="number" min="1" max="100000" bind:value={form.radius_m} required /></label>
							<label class="field">Latitude<input type="number" step="any" min="-90" max="90" bind:value={form.latitude} required /></label>
							<label class="field">Longitude<input type="number" step="any" min="-180" max="180" bind:value={form.longitude} required /></label>
						</div>
						{#if form.latitude === 0 && form.longitude === 0}
							<p class="notice warn small">Koordinat masih 0, 0 dari data contoh. Isi lokasi kantor sebelum karyawan absen WFO.</p>
						{/if}
					</section>
					<section>
						<header><h2>Jam kerja</h2><p>Absen setelah jam masuk tercatat terlambat.</p></header>
						<div class="grid-2">
							<label class="field">Jam masuk<input type="time" bind:value={form.starts} required /></label>
							<label class="field">Jam pulang<input type="time" bind:value={form.ends} required /></label>
						</div>
					</section>
					<section>
						<header><h2>Cuti dan rekap</h2><p>Jatah cuti tahunan dan tanggal cut-off rekap bulanan.</p></header>
						<div class="grid-2">
							<label class="field">Jatah cuti tahunan (hari)<input type="number" min="0" max="366" bind:value={form.annual_leave} required /></label>
							<label class="field">
								Tanggal cut-off
								<input type="number" min="1" max="31" bind:value={form.cutoff_day} required />
								<span class="hint">Rekap bulan ini berakhir sehari sebelum tanggal ini.</span>
							</label>
						</div>
					</section>
				</div>
			{/if}
		</Loaded>
	</form>

	<div class="card sections lower">
		<section>
			<header><h2>Jenis izin</h2><p>Pilihan saat karyawan mengajukan izin. Jenis yang diarsipkan tidak bisa dipilih lagi.</p></header>
			<div>
				{#if typeAct.error}<div class="notice error" role="alert">{typeAct.error}</div>{/if}
				<Loaded resource={types} what="jenis izin">
					<ul class="rows">
						{#each types.data ?? [] as t (t.id)}
							<li class={{ archived: !t.active }}>
								<strong>{t.name}</strong>
								<label class="check small">
									<input type="checkbox" checked={t.cut_annual_leave} disabled={typeAct.busy} onchange={(e) => updateType(t, { cut_annual_leave: e.currentTarget.checked })} />
									Memotong jatah cuti
								</label>
								<button class="link" type="button" disabled={typeAct.busy} onclick={() => updateType(t, { active: !t.active })}>
									{t.active ? 'Arsipkan' : 'Aktifkan'}
								</button>
							</li>
						{/each}
					</ul>
				</Loaded>
				<form class="inline" onsubmit={addType}>
					<label class="field grow"><span class="sr-only">Nama jenis izin baru</span><input placeholder="Nama jenis izin baru" bind:value={newType} required maxlength="200" /></label>
					<label class="check small"><input type="checkbox" bind:checked={newCut} />Memotong jatah cuti</label>
					<button class="btn sm" type="submit" disabled={typeAct.busy}><Plus size={16} />Tambah jenis izin</button>
				</form>
			</div>
		</section>

		<section>
			<header><h2>Hari libur</h2><p>Tidak dihitung hari kerja. Lembur di hari libur bisa dimulai tanpa absen.</p></header>
			<div>
				{#if dayAct.error}<div class="notice error" role="alert">{dayAct.error}</div>{/if}
				<Loaded resource={holidays} what="hari libur">
					<ul class="rows">
						{#each showPast ? [...past, ...upcoming] : upcoming as h (h.work_date)}
							<li class={{ archived: h.work_date < todayISO() }}>
								<Calendar size={16} />
								<strong>{dateLong(h.work_date)}</strong>
								<span class="muted">{h.name}</span>
								<button class="icon" type="button" aria-label="Hapus {h.name}" disabled={dayAct.busy} onclick={() => removeDay(h)}><X size={16} /></button>
							</li>
						{:else}
							<li class="muted">Belum ada hari libur mendatang.</li>
						{/each}
					</ul>
					{#if past.length}
						<button class="link small" type="button" onclick={() => (showPast = !showPast)}>
							{showPast ? 'Sembunyikan' : `Tampilkan ${past.length}`} hari libur yang sudah lewat
						</button>
					{/if}
				</Loaded>
				<form class="inline" onsubmit={addDay}>
					<label class="field"><span class="sr-only">Tanggal libur</span><input type="date" bind:value={newDay} required /></label>
					<label class="field grow"><span class="sr-only">Nama hari libur</span><input placeholder="Nama hari libur" bind:value={newDayName} required maxlength="200" /></label>
					<button class="btn sm" type="submit" disabled={dayAct.busy}><Plus size={16} />Tambah hari libur</button>
				</form>
			</div>
		</section>
	</div>
{/if}

<style>
	.notice {
		margin-bottom: 12px;
	}

	.sections {
		padding: 4px 20px;
	}

	.sections section {
		display: grid;
		grid-template-columns: minmax(180px, 0.8fr) minmax(0, 2fr);
		gap: 24px;
		padding: 18px 0;
	}

	.sections section + section {
		border-top: 1px solid var(--line);
	}

	.sections header h2 {
		font-size: 14px;
		font-weight: 800;
	}

	.sections header p {
		font-size: 12px;
		color: var(--muted);
	}

	.lower {
		margin-top: 16px;
	}

	.rows {
		list-style: none;
		margin: 0 0 10px;
		padding: 0;
		display: grid;
		gap: 4px;
	}

	.rows li {
		display: flex;
		align-items: center;
		gap: 12px;
		min-height: 34px;
	}

	.rows li strong {
		flex: 0 1 auto;
	}

	.rows li .check {
		margin-left: auto;
	}

	.rows li .muted {
		flex: 1;
	}

	.rows li.archived {
		opacity: 0.6;
	}

	.icon {
		display: grid;
		place-items: center;
		width: 28px;
		height: 28px;
		margin-left: auto;
		border: 0;
		border-radius: var(--r-sm);
		background: none;
		color: var(--muted);
		cursor: pointer;
	}

	.icon:hover {
		background: var(--error-soft);
		color: var(--error);
	}

	.inline {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		align-items: center;
		margin-top: 8px;
	}

	.inline .grow {
		flex: 1;
		min-width: 180px;
	}

	.inline input {
		min-height: 34px;
	}

	.small {
		font-size: 12px;
	}

	@media (max-width: 800px) {
		.sections section {
			grid-template-columns: 1fr;
			gap: 10px;
		}
	}
</style>
