<script lang="ts">
	import { api, get } from '#lib/api.js';
	import { session } from '#lib/session.svelte.js';
	import { Resource, Action } from '#lib/resource.svelte.js';
	import { PagedList, type Page } from '#lib/paged.svelte.js';
	import { roleLabel } from '#lib/format.js';
	import type { Profile, Role, UserListItem, HierarchyNode } from '#lib/types.js';
	import Loaded from '#lib/components/Loaded.svelte';
	import Avatar from '#lib/components/Avatar.svelte';
	import Dialog from '#lib/components/Dialog.svelte';
	import NoAccess from '#lib/components/NoAccess.svelte';
	import SearchBox from '#lib/components/SearchBox.svelte';
	import Pagination from '#lib/components/Pagination.svelte';
	import PagedState from '#lib/components/PagedState.svelte';
	import PersonSelect from '#lib/components/PersonSelect.svelte';
	import { Network } from '@lucide/svelte';

	const list = new PagedList<UserListItem>('/users', { active: 'true', role: '', supervisor_id: '', sort: 'name' });
	list.track();
	// The org chart has only people with a supervisor or reports, and comes whole
	// from the API, so it does not depend on which page of the table is loaded.
	const tree = new Resource(async () => {
		const [nodes, active, withBoss] = await Promise.all([
			get<HierarchyNode[]>('/users/hierarchy'),
			get<Page<UserListItem>>('/users?active=true&limit=1'),
			get<Page<UserListItem>>('/users?active=true&supervisor_id=0&limit=1')
		]);
		return { nodes, active: active.total, withoutBoss: withBoss.total };
	});

	let children = $derived.by(() => {
		const map = new Map<number, HierarchyNode[]>();
		for (const u of tree.data?.nodes ?? []) if (u.supervisor_id) map.set(u.supervisor_id, [...(map.get(u.supervisor_id) ?? []), u]);
		return map;
	});
	let roots = $derived((tree.data?.nodes ?? []).filter((u) => !u.supervisor_id));
	// Active accounts outside the chart: no supervisor and nobody reporting to them.
	let unassigned = $derived(tree.data ? tree.data.withoutBoss - roots.length : 0);

	// People who may not be chosen as supervisor of `id`: the person and everyone below them.
	function below(id: number): Set<number> {
		const out = new Set([id]);
		const stack = [id];
		while (stack.length) for (const c of children.get(stack.pop()!) ?? []) if (!out.has(c.id)) out.add(c.id), stack.push(c.id);
		return out;
	}

	// Create or edit. PUT replaces the profile, so every field is sent back.
	type Form = Omit<Profile, 'id' | 'profile_picture'> & { id: number | null; password: string; supervisor_name: string | null };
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
		supervisor_id: null,
		supervisor_name: null
	});
	let form = $state<Form>(blank());
	let editing = $state<Profile | null>(null);
	let formOpen = $state(false);
	const save = new Action();
	const load = new Action();

	function open(u?: UserListItem) {
		editing = u ?? null;
		form = u ? { ...u, user_code: u.user_code ?? '', started_work_at: u.started_work_at ?? '', password: '' } : blank();
		save.error = null;
		formOpen = true;
	}
	// The org chart holds only id, name and role; read the full profile before editing.
	async function openById(id: number) {
		let u: Profile | undefined;
		if (await load.run(async () => (u = await get<Profile>(`/users/${id}`)))) {
			const boss = tree.data?.nodes.find((n) => n.id === u!.supervisor_id)?.name ?? null;
			open({ ...u!, supervisor_name: boss, device_bound: false, reports: children.get(id)?.length ?? 0 });
		}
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
			act.done = form.id ? `Perubahan ${form.name} disimpan.` : `Akun ${form.name} dibuat.`;
			await Promise.all([list.reload(), tree.reload()]);
			if (form.id === session.me?.id) await session.load();
		}
	}

	const act = new Action();
	async function resetDevice(u: UserListItem) {
		if (!confirm(`Reset perangkat ${u.name}? Sesi aktifnya berakhir dan ponsel berikutnya yang dipakai masuk akan terdaftar.`)) return;
		if (await act.run(() => api('DELETE', `/users/${u.id}/device`), `Perangkat ${u.name} direset.`)) list.reload();
	}

	let pwUser = $state<UserListItem | null>(null);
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

{#snippet branch(u: HierarchyNode, depth: number)}
	<li style:--depth={depth}>
		<button class="node" type="button" disabled={load.busy} onclick={() => openById(u.id)}>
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
			<p>
				{#if tree.data}{tree.data.active.toLocaleString('id-ID')} akun aktif, {(tree.data.active - tree.data.withoutBoss).toLocaleString('id-ID')} punya atasan langsung.{:else}Akun, peran, dan atasan langsung.{/if}
			</p>
		</div>
		<button class="btn primary" type="button" onclick={() => open()}>Tambah pengguna</button>
	</div>

	{#if act.error}<div class="notice error" role="alert">{act.error}</div>{/if}
	{#if load.error}<div class="notice error" role="alert">{load.error}</div>{/if}
	{#if act.done}<div class="notice info" role="status">{act.done}</div>{/if}

		<div class="split">
			<section class="card tree" aria-labelledby="tree-title">
				<div class="card-head">
					<h2 id="tree-title"><Network size={16} /> Struktur atasan</h2>
					<span class="muted small">urutan persetujuan</span>
				</div>
				<Loaded resource={tree} what="struktur atasan">
					{#if roots.length}
						<ul class="tree-list">
							{#each roots as r (r.id)}{@render branch(r, 0)}{/each}
						</ul>
					{:else}
						<p class="muted small">Belum ada atasan. Pilih atasan langsung saat mengubah pengguna.</p>
					{/if}
					<p class="muted small foot">
						{unassigned.toLocaleString('id-ID')} akun aktif lain tanpa atasan langsung; pengajuan mereka langsung ke HRD.
						<button class="link" type="button" onclick={() => list.setFilter('supervisor_id', '0')}>Tampilkan semua tanpa atasan</button>
					</p>
				</Loaded>
			</section>

			<div>
				<div class="toolbar">
					<SearchBox {list} label="Cari pengguna" placeholder="Cari nama, username, email, atau kode" />
					<label class="filter">
						<span>Peran</span>
						<select value={list.filters.role} onchange={(e) => list.setFilter('role', e.currentTarget.value)}>
							<option value="">Semua</option>
							{#each ['karyawan', 'hrd', 'admin'] as r (r)}<option value={r}>{roleLabel[r]}</option>{/each}
						</select>
					</label>
					<label class="filter">
						<span>Status</span>
						<select value={list.filters.active} onchange={(e) => list.setFilter('active', e.currentTarget.value)}>
							<option value="true">Aktif</option>
							<option value="false">Nonaktif</option>
							<option value="">Semua</option>
						</select>
					</label>
					<label class="filter">
						<span>Atasan</span>
						<select value={list.filters.supervisor_id === '0' ? '0' : ''} onchange={(e) => list.setFilter('supervisor_id', e.currentTarget.value)}>
							<option value="">Semua</option>
							<option value="0">Tanpa atasan</option>
						</select>
					</label>
					<label class="filter">
						<span>Urutkan</span>
						<select value={list.filters.sort} onchange={(e) => list.setFilter('sort', e.currentTarget.value)}>
							<option value="name">Nama</option>
							<option value="newest">Terbaru dibuat</option>
							<option value="id">Terlama dibuat</option>
						</select>
					</label>
				</div>
				<div class="table-wrap">
					<PagedState {list} what="pengguna">
						{#snippet empty()}
							<p class="empty"><strong>Belum ada akun aktif.</strong> Tambahkan pengguna untuk mulai.</p>
						{/snippet}
					<table>
						<thead>
							<tr><th>Pengguna</th><th>Peran</th><th>Atasan langsung</th><th>WFH</th><th>Perangkat</th><th><span class="sr-only">Aksi</span></th></tr>
						</thead>
						<tbody>
							{#each list.items as u (u.id)}
								<tr class={{ inactive: !u.active }}>
									<td>
										<div class="person">
											<Avatar name={u.name} />
											<div><strong>{u.name}</strong><span>{u.username}{u.user_code ? `, ${u.user_code}` : ''}{u.active ? '' : ', nonaktif'}</span></div>
										</div>
									</td>
									<td>{roleLabel[u.role]}</td>
									<td>
										{u.supervisor_name ?? 'Tidak ada'}
										{#if u.reports}<span class="muted small block">memimpin {u.reports} orang</span>{/if}
									</td>
									<td>{u.can_wfh ? 'Ya' : 'Tidak'}</td>
									<td>{u.device_required ? (u.device_bound ? 'Terikat ke ponsel' : 'Wajib, belum terikat') : 'Bebas'}</td>
									<td class="row-act">
										<button class="link" type="button" onclick={() => open(u)}>Ubah</button>
										{#if u.device_bound}
											<button class="link" type="button" disabled={act.busy} onclick={() => resetDevice(u)}>Reset perangkat</button>
										{/if}
										<button class="link" type="button" onclick={() => ((pwUser = u), (pwOpen = true), (pw.error = null))}>Atur sandi</button>
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
					<Pagination {list} noun="pengguna" />
					</PagedState>
				</div>
				<p class="muted small foot">Seseorang tidak bisa menjadi atasan dari atasannya sendiri.</p>
			</div>
		</div>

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
				<div class="field">
					<label for="supervisor">Atasan langsung</label>
					<PersonSelect id="supervisor" bind:value={form.supervisor_id} bind:name={form.supervisor_name} {blocked} />
					<span class="hint">Ketik untuk mencari. Menentukan siapa yang menyetujui izin dan mengajukan lembur.</span>
				</div>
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
	.block {
		display: block;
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

	.tree-list {
		list-style: none;
		margin: 0;
		padding: 0;
		max-height: 520px;
		overflow-y: auto;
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
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
