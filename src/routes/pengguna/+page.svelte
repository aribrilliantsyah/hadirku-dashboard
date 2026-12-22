<script lang="ts">
	import { api, get } from '#lib/api.js';
	import { session } from '#lib/session.svelte.js';
	import { Resource, Action } from '#lib/resource.svelte.js';
	import { roleLabel } from '#lib/format.js';
	import type { Profile, Role } from '#lib/types.js';
	import Loaded from '#lib/components/Loaded.svelte';
	import Avatar from '#lib/components/Avatar.svelte';
	import Dialog from '#lib/components/Dialog.svelte';
	import NoAccess from '#lib/components/NoAccess.svelte';
	import { Search, Network } from '@lucide/svelte';

	// GET /users pages by 100; read all pages so the hierarchy is complete.
	const users = new Resource(async () => {
		const all: Profile[] = [];
		for (let offset = 0; ; offset += 100) {
			const page = await get<Profile[]>(`/users?offset=${offset}`);
			all.push(...page);
			if (page.length < 100) return all;
		}
	});

	let query = $state('');
	let showInactive = $state(false);
	let byId = $derived(new Map((users.data ?? []).map((u) => [u.id, u])));
	let list = $derived(
		(users.data ?? [])
			.filter((u) => showInactive || u.active)
			.filter((u) => {
				const q = query.trim().toLowerCase();
				return !q || u.name.toLowerCase().includes(q) || u.username.toLowerCase().includes(q);
			})
	);
	let active = $derived((users.data ?? []).filter((u) => u.active));
	let withBoss = $derived(active.filter((u) => u.supervisor_id).length);

	// Hierarchy: roots are active people without a supervisor who lead someone.
	let children = $derived.by(() => {
		const map = new Map<number, Profile[]>();
		for (const u of active) if (u.supervisor_id) map.set(u.supervisor_id, [...(map.get(u.supervisor_id) ?? []), u]);
		return map;
	});
	let roots = $derived(active.filter((u) => !u.supervisor_id && children.has(u.id)));
	let unassigned = $derived(active.filter((u) => !u.supervisor_id && !children.has(u.id)).length);

	// People who may not be chosen as supervisor of `id`: the person and everyone below them.
	function below(id: number): Set<number> {
		const out = new Set([id]);
		const stack = [id];
		while (stack.length) for (const c of children.get(stack.pop()!) ?? []) if (!out.has(c.id)) out.add(c.id), stack.push(c.id);
		return out;
	}

	// Create or edit. PUT replaces the profile, so every field is sent back.
	type Form = Omit<Profile, 'id' | 'profile_picture'> & { id: number | null; password: string };
	const blank = (): Form => ({
		id: null,
		username: '',
		password: '',
		name: '',
		email: '',
		role: 'karyawan',
		can_wfh: false,
		active: true,
		device_required: true,
		user_code: '',
		phone: '',
		address: '',
		description: '',
		started_work_at: '',
		supervisor_id: null
	});
	let form = $state<Form>(blank());
	let editing = $state<Profile | null>(null);
	let formOpen = $state(false);
	const save = new Action();

	function open(u?: Profile) {
		editing = u ?? null;
		form = u ? { ...u, user_code: u.user_code ?? '', started_work_at: u.started_work_at ?? '', password: '' } : blank();
		save.error = null;
		formOpen = true;
	}
	let blocked = $derived(form.id ? below(form.id) : new Set<number>());

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		const body = {
			name: form.name.trim(),
			email: form.email.trim(),
			role: form.role,
			can_wfh: form.can_wfh,
			device_required: form.device_required,
			user_code: form.user_code?.trim() ?? '',
			phone: form.phone.trim(),
			address: form.address.trim(),
			description: form.description.trim(),
			started_work_at: form.started_work_at || '',
			profile_picture: editing?.profile_picture ?? '',
			supervisor_id: form.supervisor_id ?? 0
		};
		const ok = await save.run(() =>
			form.id
				? api('PUT', `/users/${form.id}`, { ...body, active: form.active })
				: api('POST', '/users', { ...body, username: form.username.trim(), password: form.password })
		);
		if (ok) {
			formOpen = false;
			await users.reload();
			if (form.id === session.me?.id) await session.load();
		}
	}

	const act = new Action();
	async function resetDevice(u: Profile) {
		if (!confirm(`Reset perangkat ${u.name}? Sesi aktifnya berakhir dan ponsel berikutnya yang dipakai masuk akan terdaftar.`)) return;
		await act.run(() => api('DELETE', `/users/${u.id}/device`), `Perangkat ${u.name} direset.`);
	}

	let pwUser = $state<Profile | null>(null);
	let pwOpen = $state(false);
	let newPassword = $state('');
	const pw = new Action();
	async function setPassword(e: SubmitEvent) {
		e.preventDefault();
		if (await pw.run(() => api('PUT', `/users/${pwUser!.id}/password`, { new_password: newPassword }))) {
			act.done = `Sandi ${pwUser!.name} diatur ulang. Sesi aktifnya berakhir.`;
			pwOpen = false;
			newPassword = '';
		}
	}
</script>

{#snippet branch(u: Profile, depth: number)}
	<li style:--depth={depth}>
		<button class="node" type="button" onclick={() => open(u)}>
			<Avatar name={u.name} dark={depth === 0} size={24} />
			<strong>{u.name}</strong>
			<span>{roleLabel[u.role]}</span>
		</button>
	</li>
	{#each children.get(u.id) ?? [] as c (c.id)}
		{@render branch(c, depth + 1)}
	{/each}
{/snippet}

{#if !session.admin}
	<NoAccess who="admin (IT)" />
{:else}
	<div class="page-head">
		<div>
			<h1>Pengguna & atasan</h1>
			<p>{active.length} akun aktif, {withBoss} punya atasan langsung.</p>
		</div>
		<div class="actions">
			<label class="search">
				<Search size={16} />
				<span class="sr-only">Cari pengguna</span>
				<input type="search" placeholder="Cari nama atau username" bind:value={query} />
			</label>
			<button class="btn primary" type="button" onclick={() => open()}>Tambah pengguna</button>
		</div>
	</div>

	{#if act.error}<div class="notice error" role="alert">{act.error}</div>{/if}
	{#if act.done}<div class="notice info" role="status">{act.done}</div>{/if}

	<Loaded resource={users} what="pengguna">
		<div class="split">
			<section class="card tree" aria-labelledby="tree-title">
				<div class="card-head">
					<h2 id="tree-title"><Network size={16} /> Struktur atasan</h2>
					<span class="muted small">urutan persetujuan</span>
				</div>
				{#if roots.length}
					<ul>
						{#each roots as r (r.id)}{@render branch(r, 0)}{/each}
					</ul>
				{:else}
					<p class="muted small">Belum ada atasan. Pilih atasan langsung saat mengubah pengguna.</p>
				{/if}
				<p class="muted small foot">
					{unassigned} akun tanpa atasan langsung dan tanpa anggota; pengajuan mereka langsung ke HRD.
				</p>
			</section>

			<div>
				<label class="check small toggle"><input type="checkbox" bind:checked={showInactive} />Tampilkan akun nonaktif</label>
				<div class="table-wrap">
					<table>
						<thead>
							<tr><th>Pengguna</th><th>Peran</th><th>Atasan langsung</th><th>WFH</th><th>Perangkat</th><th><span class="sr-only">Aksi</span></th></tr>
						</thead>
						<tbody>
							{#each list as u (u.id)}
								<tr class={{ inactive: !u.active }}>
									<td>
										<div class="person">
											<Avatar name={u.name} />
											<div><strong>{u.name}</strong><span>{u.username}{u.active ? '' : ', nonaktif'}</span></div>
										</div>
									</td>
									<td>{roleLabel[u.role]}</td>
									<td>{u.supervisor_id ? (byId.get(u.supervisor_id)?.name ?? `#${u.supervisor_id}`) : 'Tidak ada'}</td>
									<td>{u.can_wfh ? 'Ya' : 'Tidak'}</td>
									<td>{u.device_required ? 'Wajib ponsel terdaftar' : 'Bebas'}</td>
									<td class="row-act">
										<button class="link" type="button" onclick={() => open(u)}>Ubah</button>
										{#if u.device_required}
											<button class="link" type="button" disabled={act.busy} onclick={() => resetDevice(u)}>Reset perangkat</button>
										{/if}
										<button class="link" type="button" onclick={() => ((pwUser = u), (pwOpen = true), (pw.error = null))}>Atur sandi</button>
									</td>
								</tr>
							{:else}
								<tr><td colspan="6" class="empty">Tidak ada pengguna yang cocok dengan pencarian.</td></tr>
							{/each}
						</tbody>
					</table>
				</div>
				<p class="muted small foot">Seseorang tidak bisa menjadi atasan dari atasannya sendiri.</p>
			</div>
		</div>
	</Loaded>

	<Dialog bind:open={formOpen} title={editing ? `Ubah ${editing.name}` : 'Tambah pengguna'}>
		<form class="stack" onsubmit={submit}>
			{#if save.error}<div class="notice error" role="alert">{save.error}</div>{/if}
			<div class="grid-2">
				<label class="field">Nama lengkap<input bind:value={form.name} required maxlength="200" /></label>
				<label class="field">Email<input type="email" bind:value={form.email} required maxlength="254" placeholder="nama@kantor.co.id" /></label>
				{#if !editing}
					<label class="field">Username<input bind:value={form.username} required maxlength="128" autocomplete="off" /></label>
					<label class="field">
						Sandi awal
						<input type="password" bind:value={form.password} required minlength="12" maxlength="72" autocomplete="new-password" />
						<span class="hint">12 sampai 72 karakter.</span>
					</label>
				{/if}
				<label class="field">
					Peran
					<select bind:value={form.role}>
						{#each ['karyawan', 'hrd', 'admin'] as r (r)}<option value={r as Role}>{roleLabel[r]}</option>{/each}
					</select>
				</label>
				<label class="field">
					Atasan langsung
					<select bind:value={form.supervisor_id}>
						<option value={null}>Tidak ada</option>
						{#each active.filter((u) => !blocked.has(u.id)) as u (u.id)}
							<option value={u.id}>{u.name} ({roleLabel[u.role]})</option>
						{/each}
					</select>
					<span class="hint">Menentukan siapa yang menyetujui izin dan mengajukan lembur.</span>
				</label>
				<label class="field">Kode karyawan<input bind:value={form.user_code} maxlength="64" /></label>
				<label class="field">Mulai kerja<input type="date" bind:value={form.started_work_at} /></label>
				<label class="field">Telepon<input type="tel" bind:value={form.phone} maxlength="64" /></label>
			</div>
			<div class="checks">
				<label class="check"><input type="checkbox" bind:checked={form.can_wfh} />Boleh WFH</label>
				<label class="check"><input type="checkbox" bind:checked={form.device_required} />Wajib ponsel terdaftar</label>
				{#if editing}<label class="check"><input type="checkbox" bind:checked={form.active} />Akun aktif</label>{/if}
			</div>
			{#if editing}<p class="muted small">Menyimpan perubahan mengakhiri sesi pengguna ini.</p>{/if}
			<div class="actions end">
				<button class="btn" type="button" onclick={() => (formOpen = false)}>Batal</button>
				<button class="btn primary" type="submit" disabled={save.busy}>{save.busy ? 'Menyimpan…' : editing ? 'Simpan perubahan' : 'Tambah pengguna'}</button>
			</div>
		</form>
	</Dialog>

	<Dialog bind:open={pwOpen} title="Atur ulang sandi">
		<form class="stack" onsubmit={setPassword}>
			<p class="muted">Sandi baru untuk {pwUser?.name}. Sampaikan langsung ke pemilik akun.</p>
			{#if pw.error}<div class="notice error" role="alert">{pw.error}</div>{/if}
			<label class="field">
				Sandi baru
				<input type="password" bind:value={newPassword} required minlength="12" maxlength="72" autocomplete="new-password" />
				<span class="hint">12 sampai 72 karakter.</span>
			</label>
			<div class="actions end">
				<button class="btn" type="button" onclick={() => (pwOpen = false)}>Batal</button>
				<button class="btn primary" type="submit" disabled={pw.busy}>{pw.busy ? 'Menyimpan…' : 'Atur sandi'}</button>
			</div>
		</form>
	</Dialog>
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
		min-height: 38px;
		padding-left: 32px;
		width: 240px;
	}

	.notice {
		margin-bottom: 12px;
	}

	.split {
		display: grid;
		grid-template-columns: minmax(260px, 340px) minmax(0, 1fr);
		gap: 16px;
		align-items: start;
	}

	.tree h2 {
		display: flex;
		align-items: center;
		gap: 6px;
	}

	.tree ul {
		list-style: none;
		margin: 0;
		padding: 0;
	}

	.node {
		display: flex;
		align-items: center;
		gap: 8px;
		width: 100%;
		min-height: 32px;
		padding: 2px 6px 2px calc(6px + var(--depth) * 18px);
		border: 0;
		border-radius: var(--r-sm);
		background: none;
		font: inherit;
		font-size: 13px;
		color: var(--ink);
		text-align: left;
		cursor: pointer;
	}

	.node:hover {
		background: var(--mist);
	}

	.node span {
		color: var(--muted);
		font-size: 12px;
	}

	.foot {
		margin-top: 10px;
	}

	.toggle {
		margin-bottom: 8px;
	}

	tr.inactive td {
		color: var(--muted);
	}

	.row-act {
		white-space: nowrap;
		text-align: right;
	}

	.row-act .link + .link {
		margin-left: 12px;
	}

	.checks {
		display: flex;
		flex-wrap: wrap;
		gap: 16px;
	}

	.end {
		justify-content: flex-end;
	}

	@media (max-width: 1100px) {
		.split {
			grid-template-columns: 1fr;
		}
	}
</style>
