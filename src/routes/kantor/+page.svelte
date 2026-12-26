<script lang="ts">
	import { officeService } from '#lib/services/index.js';
	import { session } from '#lib/state/session.svelte.js';
	import { Action, Resource } from '#lib/state/resource.svelte.js';
	import { PagedList } from '#lib/state/paged.svelte.js';
	import { dateLong, todayISO } from '#lib/utils/format.js';
	import type { AbsenceType, Holiday, Office } from '#lib/types/index.js';
	import ConfirmDialog from '#lib/components/ui/ConfirmDialog.svelte';
	import Dialog from '#lib/components/ui/Dialog.svelte';
	import Loaded from '#lib/components/ui/Loaded.svelte';
	import NoAccess from '#lib/components/ui/NoAccess.svelte';
	import PagedState from '#lib/components/ui/PagedState.svelte';
	import Pagination from '#lib/components/ui/Pagination.svelte';
	import { Calendar, Plus, X } from '#lib/components/ui/icons.js';

	const office = new Resource(() => officeService.getOffice());
	const types = new Resource(() => officeService.getAbsenceTypes());
	const thisYear = todayISO().slice(0, 4);
	const holidays = new PagedList<Holiday>(officeService.holidaysEndpoint, { year: thisYear }, 'h');
	holidays.track();

	let form = $state<Office | null>(null);
	$effect(() => {
		if (office.data && !form) form = { ...office.data };
	});
	let dirty = $derived(!!form && !!office.data && JSON.stringify(form) !== JSON.stringify(office.data));
	const save = new Action();

	async function saveOffice(e: SubmitEvent) {
		e.preventDefault();
		if (!form) return;
		const ok = await save.run(
			() =>
				officeService.updateOffice({
					...form!,
					radius_m: Number(form!.radius_m),
					annual_leave: Number(form!.annual_leave),
					cutoff_day: Number(form!.cutoff_day),
					latitude: Number(form!.latitude),
					longitude: Number(form!.longitude)
				}),
			'Pengaturan kantor disimpan.'
		);
		if (ok) {
			await office.reload();
			form = { ...office.data! };
		}
	}

	let addModalOpen = $state(false);

	const typeAct = new Action();
	let newType = $state('');
	let newCut = $state(false);
	async function updateType(t: AbsenceType, patch: Partial<AbsenceType>) {
		if (
			await typeAct.run(() =>
				officeService.updateAbsenceType(t.id, {
					name: t.name,
					cut_annual_leave: t.cut_annual_leave,
					active: t.active,
					...patch
				})
			)
		) {
			types.reload();
		}
	}
	async function addType(e: SubmitEvent) {
		e.preventDefault();
		const ok = await typeAct.run(
			() => officeService.createAbsenceType({ name: newType.trim(), cut_annual_leave: newCut }),
			'Jenis izin ditambahkan.'
		);
		if (ok) {
			newType = '';
			newCut = false;
			types.reload();
		}
	}

	const dayAct = new Action();
	let newDay = $state('');
	let newDayName = $state('');
	async function addDay(e: SubmitEvent) {
		e.preventDefault();
		const ok = await dayAct.run(
			() => officeService.upsertHoliday(newDay, { name: newDayName.trim() }),
			'Hari libur disimpan.'
		);
		if (ok) {
			newDay = '';
			newDayName = '';
			holidays.reload();
		}
	}
	let deleteDayTarget = $state<Holiday | null>(null);
	let deleteDayOpen = $state(false);
	function askRemoveDay(h: Holiday) {
		deleteDayTarget = h;
		deleteDayOpen = true;
	}
	async function confirmRemoveDay() {
		if (!deleteDayTarget) return;
		const h = deleteDayTarget;
		if (await dayAct.run(() => officeService.deleteHoliday(h.work_date), 'Hari libur dihapus.')) {
			deleteDayOpen = false;
			deleteDayTarget = null;
			holidays.reload();
		}
	}
</script>

{#if !session.manager}
	<NoAccess who="HRD dan admin" />
{:else}
	<div class="page-head">
		<div>
			<h1>Pengaturan kantor</h1>
			<p>Berlaku untuk semua karyawan setelah disimpan.</p>
		</div>
		<div class="actions">
			<button class="btn" type="button" disabled={!dirty || save.busy} onclick={() => (form = { ...office.data! })}>Batalkan</button>
			<button class="btn primary" type="submit" form="office-form" disabled={!dirty || save.busy}>
				{save.busy ? 'Menyimpan…' : 'Simpan perubahan'}
			</button>
		</div>
	</div>

	{#if save.error}<div class="notice error" role="alert">{save.error}</div>{/if}
	{#if save.done && !dirty}<div class="notice info" role="status">{save.done}</div>{/if}
	{#if typeAct.done}<div class="notice info" role="status">{typeAct.done}</div>{/if}
	{#if dayAct.done}<div class="notice info" role="status">{dayAct.done}</div>{/if}

	<div class="card sections">
		<form id="office-form" onsubmit={saveOffice}>
			<Loaded resource={office} what="pengaturan kantor">
				{#if form}
					<section>
						<header><h2>Lokasi kantor</h2><p>Titik dan radius menentukan siapa yang boleh absen WFO.</p></header>
						<div class="content">
							<div class="grid-2">
								<label class="field">Nama kantor<input bind:value={form.name} required maxlength="200" /></label>
								<label class="field">Radius (meter)<input type="number" min="1" max="100000" bind:value={form.radius_m} required /></label>
								<label class="field">Latitude<input type="number" step="any" min="-90" max="90" bind:value={form.latitude} required /></label>
								<label class="field">Longitude<input type="number" step="any" min="-180" max="180" bind:value={form.longitude} required /></label>
							</div>
							{#if form.latitude === 0 && form.longitude === 0}
								<p class="notice warn small">Koordinat masih 0, 0 dari data contoh. Isi lokasi kantor sebelum karyawan absen WFO.</p>
							{/if}
						</div>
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
				{/if}
			</Loaded>
		</form>

		<section>
			<header><h2>Jenis izin</h2><p>Pilihan saat karyawan mengajukan izin. Jenis yang dinonaktifkan tidak bisa dipilih lagi.</p></header>
			<div class="content">
				{#if typeAct.error}<div class="notice error" role="alert">{typeAct.error}</div>{/if}
				<Loaded resource={types} what="jenis izin">
					<ul class="rows">
						{#each types.data ?? [] as t (t.id)}
							<li class={{ archived: !t.active }}>
								<strong>{t.name}</strong>
								<button
									type="button"
									class="cut-btn"
									disabled={typeAct.busy}
									title="Klik untuk ubah potong jatah cuti"
									onclick={() => updateType(t, { cut_annual_leave: !t.cut_annual_leave })}
								>
									{t.cut_annual_leave ? 'memotong jatah cuti' : 'tidak memotong jatah cuti'}
								</button>
								<button
									type="button"
									role="switch"
									class={['switch', { on: t.active }]}
									aria-checked={t.active}
									aria-label="{t.active ? 'Nonaktifkan' : 'Aktifkan'} {t.name}"
									disabled={typeAct.busy}
									onclick={() => updateType(t, { active: !t.active })}
								>
									<span class="knob"></span>
								</button>
							</li>
						{/each}
					</ul>
				</Loaded>
				<button class="link add-link" type="button" onclick={() => (addModalOpen = true)}>
					<Plus size={14} strokeWidth={2.2} />Tambah jenis izin
				</button>
			</div>
		</section>

		<section>
			<header><h2>Hari libur</h2><p>Tidak dihitung hari kerja. Lembur di hari libur bisa dimulai tanpa absen.</p></header>
			<div class="content">
				{#if dayAct.error}<div class="notice error" role="alert">{dayAct.error}</div>{/if}
				<div class="holiday-head">
					<select
						class="year-select"
						aria-label="Filter tahun libur"
						value={holidays.filters.year}
						onchange={(e) => holidays.setFilter('year', e.currentTarget.value)}
					>
						{#each [Number(thisYear) + 1, Number(thisYear), Number(thisYear) - 1, Number(thisYear) - 2] as y (y)}
							<option value={String(y)}>Tahun {y}</option>
						{/each}
						<option value="">Semua tahun</option>
					</select>
				</div>
				<PagedState list={holidays} what="hari libur">
					{#snippet empty()}
						<p class="muted small">Belum ada hari libur {holidays.filters.year ? `tahun ${holidays.filters.year}` : ''}.</p>
					{/snippet}
					<ul class="rows">
						{#each holidays.items as h (h.work_date)}
							<li class={{ archived: h.work_date < todayISO() }}>
								<Calendar size={16} strokeWidth={1.75} aria-hidden="true" />
								<strong>{dateLong(h.work_date)}</strong>
								<span class="muted">{h.name}</span>
								<button class="icon-btn" type="button" aria-label="Hapus {h.name}" disabled={dayAct.busy} onclick={() => askRemoveDay(h)}>
									<X size={14} strokeWidth={1.75} />
								</button>
							</li>
						{/each}
					</ul>
					{#if holidays.pages > 1}
						<div class="hol-pager">
							<Pagination list={holidays} noun="hari libur" />
						</div>
					{/if}
				</PagedState>
				<button class="link add-link" type="button" onclick={() => (addModalOpen = true)}>
					<Plus size={14} strokeWidth={2.2} />Tambah hari libur
				</button>
			</div>
		</section>
	</div>

	<Dialog bind:open={addModalOpen} width={560} title="Tambah jenis izin & hari libur">
		<div class="modal-body">
			<form class="sub-form" onsubmit={addType}>
				<h3>Jenis izin baru</h3>
				{#if typeAct.error}<div class="notice error" role="alert">{typeAct.error}</div>{/if}
				<label class="field">
					Nama jenis izin
					<input placeholder="Contoh: Cuti melahirkan / mendampingi" bind:value={newType} required maxlength="200" />
				</label>
				<div class="check-row">
					<label class="check"><input type="checkbox" bind:checked={newCut} />Memotong jatah cuti tahunan</label>
					<button class="btn sm btn-outline-blue" type="submit" disabled={typeAct.busy}>
						<Plus size={14} strokeWidth={2} />Tambah jenis izin
					</button>
				</div>
			</form>

			<hr class="divider" />

			<form class="sub-form" onsubmit={addDay}>
				<h3>Tambah hari libur nasional</h3>
				{#if dayAct.error}<div class="notice error" role="alert">{dayAct.error}</div>{/if}
				<div class="holiday-grid">
					<label class="field">
						Tanggal libur
						<input type="date" bind:value={newDay} required />
					</label>
					<label class="field">
						Nama hari libur
						<input placeholder="Contoh: Hari Suci Nyepi" bind:value={newDayName} required maxlength="200" />
					</label>
				</div>
				<p class="muted small">Hari libur tidak dihitung hari kerja. Lembur di hari libur bisa dimulai tanpa absen masuk.</p>
				<div class="actions end">
					<button class="btn" type="button" onclick={() => (addModalOpen = false)}>Tutup</button>
					<button class="btn primary" type="submit" disabled={dayAct.busy}>
						{dayAct.busy ? 'Menyimpan…' : 'Simpan hari libur'}
					</button>
				</div>
			</form>
		</div>
	</Dialog>

	<ConfirmDialog
		bind:open={deleteDayOpen}
		title="Hapus hari libur?"
		message="Apakah Anda yakin ingin menghapus tanggal ini dari daftar hari libur?"
		description="Tanggal yang dihapus akan dihitung kembali sebagai hari kerja biasa untuk seluruh karyawan."
		details={deleteDayTarget
			? [
					{ label: 'Hari libur', value: deleteDayTarget.name },
					{ label: 'Tanggal', value: dateLong(deleteDayTarget.work_date) }
				]
			: []}
		confirmLabel="Ya, hapus"
		cancelLabel="Kembali"
		busyLabel="Menghapus…"
		busy={dayAct.busy}
		onconfirm={confirmRemoveDay}
	/>
{/if}

<style>
	.notice {
		margin-bottom: 12px;
	}

	.sections {
		padding: 0 20px;
	}

	.sections section {
		display: grid;
		grid-template-columns: minmax(200px, 260px) minmax(0, 1fr);
		gap: 28px;
		padding: 18px 0;
		border-top: 1px solid var(--line);
	}

	.sections form section:first-child {
		border-top: 0;
	}

	.sections header {
		display: grid;
		align-content: start;
		gap: 3px;
	}

	.sections header h2 {
		font-size: 14px;
		font-weight: 800;
	}

	.sections header p {
		font-size: 12px;
		color: var(--muted);
	}

	.content {
		display: grid;
		gap: 10px;
	}

	.rows {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 10px;
	}

	.rows li {
		display: flex;
		align-items: center;
		gap: 10px;
		min-height: 24px;
	}

	.rows li > :global(svg) {
		flex: none;
		color: var(--blue);
	}

	.rows li strong {
		font-size: 13px;
		font-weight: 700;
	}

	.rows li .muted {
		flex: 1;
		font-size: 12px;
	}

	.rows li.archived {
		opacity: 0.55;
	}

	.cut-btn {
		margin-left: auto;
		border: 0;
		background: none;
		padding: 3px 8px;
		border-radius: var(--radius);
		font: inherit;
		font-size: 12px;
		color: var(--muted);
		cursor: pointer;
	}

	.cut-btn:hover {
		background: var(--mist);
		color: var(--ink);
	}

	.switch {
		position: relative;
		flex: none;
		width: 36px;
		height: 20px;
		padding: 2px;
		border: 0;
		border-radius: var(--radius);
		background: var(--line);
		cursor: pointer;
		transition: background-color 0.15s ease;
	}

	.switch.on {
		background: var(--blue);
	}

	.switch .knob {
		display: block;
		width: 16px;
		height: 16px;
		border-radius: var(--radius-full);
		background: var(--white);
		transform: translateX(0);
		transition: transform 0.15s ease;
	}

	.switch.on .knob {
		transform: translateX(16px);
	}

	.add-link {
		justify-self: start;
		display: inline-flex;
		align-items: center;
		gap: 4px;
		font-size: 12px;
	}

	.holiday-head {
		display: flex;
		align-items: center;
	}

	.year-select {
		width: auto;
		min-height: 36px;
		padding: 4px 36px 4px 12px;
		border-width: 1px;
		border-radius: var(--radius);
		font-size: 13px;
		font-weight: 600;
	}

	.hol-pager {
		border: 1px solid var(--line);
		border-radius: var(--radius);
		overflow: hidden;
	}

	.icon-btn {
		display: grid;
		place-items: center;
		width: 28px;
		height: 28px;
		margin-left: auto;
		border: 0;
		border-radius: var(--radius);
		background: none;
		color: var(--muted);
		cursor: pointer;
	}

	.icon-btn:hover {
		background: var(--error-soft);
		color: var(--error);
	}

	.modal-body {
		display: grid;
		gap: 18px;
	}

	.sub-form {
		display: grid;
		gap: 12px;
	}

	.sub-form h3 {
		font-size: 14px;
		font-weight: 800;
	}

	.check-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		flex-wrap: wrap;
	}

	.btn-outline-blue {
		border-color: var(--blue);
		color: var(--blue);
	}

	.btn-outline-blue:hover {
		background: var(--blue-soft);
	}

	.holiday-grid {
		display: grid;
		grid-template-columns: 180px minmax(0, 1fr);
		gap: 12px;
	}

	@media (max-width: 800px) {
		.sections section,
		.holiday-grid {
			grid-template-columns: 1fr;
			gap: 10px;
		}
	}
</style>
