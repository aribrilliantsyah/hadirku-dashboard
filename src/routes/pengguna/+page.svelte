<script lang="ts">
	import { userService } from '#lib/services/index.js';
	import { session } from '#lib/state/session.svelte.js';
	import { Action, Resource } from '#lib/state/resource.svelte.js';
	import { PagedList } from '#lib/state/paged.svelte.js';
	import { roleLabel } from '#lib/utils/format.js';
	import type { HierarchyNode, Profile, Role, UserListItem } from '#lib/types/index.js';
	import Avatar from '#lib/components/ui/Avatar.svelte';
	import Dialog from '#lib/components/ui/Dialog.svelte';
	import Loaded from '#lib/components/ui/Loaded.svelte';
	import NoAccess from '#lib/components/ui/NoAccess.svelte';
	import PagedState from '#lib/components/ui/PagedState.svelte';
	import Pagination from '#lib/components/ui/Pagination.svelte';
	import SearchBox from '#lib/components/ui/SearchBox.svelte';
	import PersonSelect from '#lib/components/domain/PersonSelect.svelte';
	import { ChevronRight, Network, Smartphone } from '#lib/components/ui/icons.js';

	const list = new PagedList<UserListItem>(userService.endpoint, {
		active: 'true',
		role: '',
		supervisor_id: '',
		sort: 'name'
	});
	list.track();

	const tree = new Resource(async () => {
		const [nodes, active, withBoss] = await Promise.all([
			userService.getHierarchy(),
			userService.list({ active: 'true', limit: 1 }),
			userService.list({ active: 'true', supervisor_id: 0, limit: 1 })
		]);
		return { nodes, active: active.total, withoutBoss: withBoss.total };
	});

	let children = $derived.by(() => {
		const map = new Map<number, HierarchyNode[]>();
		for (const u of tree.data?.nodes ?? []) {
			if (u.supervisor_id) map.set(u.supervisor_id, [...(map.get(u.supervisor_id) ?? []), u]);
		}
		return map;
	});
	let roots = $derived((tree.data?.nodes ?? []).filter((u) => !u.supervisor_id));
	let unassigned = $derived(tree.data ? tree.data.withoutBoss - roots.length : 0);

	function below(id: number): Set<number> {
		const out = new Set([id]);
		const stack = [id];
		while (stack.length) {
			for (const c of children.get(stack.pop()!) ?? []) {
				if (!out.has(c.id)) {
					out.add(c.id);
					stack.push(c.id);
				}
			}
		}
		return out;
	}

	type Form = Omit<Profile, 'id' | 'profile_picture'> & {
		id: number | null;
		password: string;
		supervisor_name: string | null;
	};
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

	async function openById(id: number) {
		let u: Profile | undefined;
		if (await load.run(async () => (u = await userService.getById(id)))) {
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
				? userService.update(form.id, { ...body, active: form.active })
				: userService.create({ ...body, username: form.username.trim(), password: form.password })
		);
		if (ok) {
			formOpen = false;
			act.done = form.id ? `Perubahan ${form.name} disimpan.` : `Akun ${form.name} dibuat.`;
			await Promise.all([list.reload(), tree.reload()]);
			if (form.id === session.me?.id) await session.load();
		}
	}

	const act = new Action();
	let resetUser = $state<UserListItem | null>(null);
	let resetOpen = $state(false);
	async function confirmResetDevice() {
		if (!resetUser) return;
		const u = resetUser;
		if (await act.run(() => userService.resetDevice(u.id), `Perangkat ${u.name} direset.`)) {
			resetOpen = false;
			resetUser = null;
			list.reload();
		}
	}

	let pwUser = $state<UserListItem | null>(null);
	let pwOpen = $state(false);
	let newPassword = $state('');
	const pw = new Action();
	async function setPassword(e: SubmitEvent) {
		e.preventDefault();
		if (await pw.run(() => userService.resetPassword(pwUser!.id, { new_password: newPassword }))) {
			act.done = `Sandi ${pwUser!.name} diatur ulang. Sesi aktifnya berakhir.`;
			pwOpen = false;
			newPassword = '';
		}
	}
</script>

{#snippet branch(u: HierarchyNode, depth: number)}
	<li style:--depth={depth}>
		<button class="node" type="button" disabled={load.busy} onclick={() => openById(u.id)}>
			{#if depth === 0}
				<Network size={14} strokeWidth={1.75} class="node-icon" aria-hidden="true" />
			{:else}
				<ChevronRight size={14} strokeWidth={1.75} class="node-icon" aria-hidden="true" />
			{/if}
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
		<div class="head-controls">
			<SearchBox {list} compact label="Cari pengguna" placeholder="Cari nama, username, email, atau kode" />
			<button class="btn primary" type="button" onclick={() => open()}>Tambah pengguna</button>
		</div>
	</div>

	{#if act.error}<div class="notice error" role="alert">{act.error}</div>{/if}
	{#if load.error}<div class="notice error" role="alert">{load.error}</div>{/if}
	{#if act.done}<div class="notice info" role="status">{act.done}</div>{/if}

	<div class="split">
		<section class="card tree" aria-labelledby="tree-title">
			<div class="card-head">
				<h2 id="tree-title">Struktur atasan</h2>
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
				<hr class="divider" />
				<p class="muted small">
					Karyawan tanpa atasan langsung mengajukan ke HRD ({unassigned.toLocaleString('id-ID')} akun).
					<button class="link inline-link" type="button" onclick={() => list.setFilter('supervisor_id', '0')}>Tampilkan tanpa atasan</button>
				</p>
			</Loaded>
		</section>

		<div class="right-col">
			<div class="toolbar compact-toolbar">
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
							<tr>
								<th class="col-user">Pengguna</th>
								<th>Peran</th>
								<th>Atasan langsung</th>
								<th class="center">WFH</th>
								<th>Perangkat</th>
								<th class="num">Aksi</th>
							</tr>
						</thead>
						<tbody>
							{#each list.items as u (u.id)}
								<tr class={{ inactive: !u.active }}>
									<td class="col-user">
										<div class="person">
											<Avatar name={u.name} />
											<div>
												<strong class="user-name">
													{u.name}
													{#if !u.active}<span class="cell-badge muted inline-tag">Nonaktif</span>{/if}
												</strong>
												<span>{u.username}{u.user_code ? ` · ${u.user_code}` : ''}</span>
											</div>
										</div>
									</td>
									<td class="nowrap">
										<span class={['cell-badge', { blue: u.role === 'admin' || u.role === 'hrd' }]}>
											{roleLabel[u.role]}
										</span>
									</td>
									<td class="nowrap">
										<div class="sup-cell">
											<span class={{ muted: !u.supervisor_name }}>{u.supervisor_name ?? 'Tidak ada'}</span>
											{#if u.reports}<small class="muted">Memimpin {u.reports} orang</small>{/if}
										</div>
									</td>
									<td class="center nowrap">
										<span class={['cell-badge', u.can_wfh ? 'blue' : 'muted']}>{u.can_wfh ? 'Ya' : 'Tidak'}</span>
									</td>
									<td class="nowrap">
										{#if !u.device_required}
											<span class="cell-badge muted">Bebas</span>
										{:else if u.device_bound}
											<span class="cell-badge blue">Terdaftar</span>
										{:else}
											<span class="cell-badge warn">Belum ada</span>
										{/if}
									</td>
									<td class="row-act">
										{#if u.device_bound}
											<button class="link" type="button" disabled={act.busy} onclick={() => ((resetUser = u), (resetOpen = true))}>
												Reset perangkat
											</button>
										{/if}
										<button class="link" type="button" onclick={() => open(u)}>Ubah</button>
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

	<Dialog bind:open={formOpen} width={620} title={editing ? `Ubah ${editing.name}` : 'Tambah pengguna baru'}>
		<form class="stack" onsubmit={submit}>
			{#if save.error}<div class="notice error" role="alert">{save.error}</div>{/if}
			<div class="grid-2">
				<label class="field">Nama lengkap<input bind:value={form.name} required maxlength="200" /></label>
				<label class="field">Email<input type="email" bind:value={form.email} required maxlength="254" placeholder="nama@kantor.co.id" /></label>
				{#if !editing}
					<label class="field">Username<input bind:value={form.username} required maxlength="128" autocomplete="off" /></label>
					<label class="field">
						Sandi awal (12–72 karakter)
						<input type="password" bind:value={form.password} required minlength="12" maxlength="72" autocomplete="new-password" />
					</label>
				{/if}
				<label class="field">
					Peran
					<select bind:value={form.role}>
						{#each ['karyawan', 'hrd', 'admin'] as r (r)}<option value={r as Role}>{roleLabel[r]}</option>{/each}
					</select>
				</label>
				<div class="field">
					<label for="supervisor">Atasan langsung (cari nama)</label>
					<PersonSelect id="supervisor" bind:value={form.supervisor_id} bind:name={form.supervisor_name} {blocked} />
				</div>
			</div>
			<div class="grid-3">
				<label class="field">Kode karyawan<input bind:value={form.user_code} maxlength="64" /></label>
				<label class="field">Mulai kerja<input type="date" bind:value={form.started_work_at} /></label>
				<label class="field">Telepon<input type="tel" bind:value={form.phone} maxlength="64" /></label>
			</div>
			<div class="checks">
				<label class="check"><input type="checkbox" bind:checked={form.can_wfh} />Boleh WFH</label>
				<label class="check"><input type="checkbox" bind:checked={form.device_required} />Wajib ponsel terdaftar</label>
				{#if editing}<label class="check"><input type="checkbox" bind:checked={form.active} />Akun aktif</label>{/if}
			</div>
			<p class="muted small">
				Atasan yang membentuk siklus otomatis tidak ditawarkan.{editing ? ' Menyimpan perubahan mengakhiri sesi pengguna ini.' : ''}
			</p>
			<div class="actions end">
				<button class="btn" type="button" onclick={() => (formOpen = false)}>Batal</button>
				<button class="btn primary" type="submit" disabled={save.busy}>
					{save.busy ? 'Menyimpan…' : editing ? 'Simpan perubahan' : 'Tambah pengguna'}
				</button>
			</div>
		</form>
	</Dialog>

	<Dialog bind:open={pwOpen} width={440} title="Atur ulang sandi">
		<form class="stack" onsubmit={setPassword}>
			<p class="muted subtitle">
				Sandi baru untuk {pwUser?.name}. Sampaikan langsung ke pemilik akun. Sesi aktifnya akan berakhir otomatis.
			</p>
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

	<Dialog bind:open={resetOpen} width={450} title="Reset perangkat terdaftar?">
		{#if resetUser}
			<div class="stack">
				<div class="warn-banner">
					<Smartphone size={18} strokeWidth={1.75} aria-hidden="true" />
					<span>Perangkat terdaftar milik {resetUser.name} ({resetUser.username}) akan dilepas dari akun ini.</span>
				</div>
				<p class="reset-copy">
					Sesi aktif di ponsel lama akan segera berakhir. Ponsel berikutnya yang digunakan masuk oleh {resetUser.name} akan otomatis terdaftar sebagai perangkat utamanya.
				</p>
				<div class="actions end">
					<button class="btn" type="button" onclick={() => (resetOpen = false)}>Batal</button>
					<button class="btn danger-solid" type="button" disabled={act.busy} onclick={confirmResetDevice}>
						{act.busy ? 'Mereset…' : 'Ya, reset perangkat'}
					</button>
				</div>
			</div>
		{/if}
	</Dialog>
{/if}

<style>
	.split {
		display: grid;
		grid-template-columns: minmax(240px, 272px) minmax(0, 1fr);
		gap: 16px;
		align-items: start;
	}

	.col-user {
		min-width: 200px;
	}

	.user-name {
		display: inline-flex;
		align-items: center;
		gap: 6px;
	}

	.inline-tag {
		padding: 1px 6px;
		font-size: 10.5px;
	}

	.sup-cell {
		display: grid;
		gap: 1px;
		line-height: 1.35;
	}

	.sup-cell small {
		font-size: 11.5px;
		font-weight: 500;
	}

	.tree {
		display: grid;
		gap: 10px;
	}

	.notice {
		margin-bottom: 12px;
	}

	.tree .card-head {
		margin-bottom: 0;
	}

	.tree-list {
		list-style: none;
		margin: 0;
		padding: 0;
		max-height: 520px;
		overflow-y: auto;
		display: grid;
		gap: 4px;
	}

	.node {
		display: flex;
		align-items: center;
		gap: 6px;
		width: 100%;
		min-height: 30px;
		padding: 2px 8px 2px calc(4px + var(--depth) * 20px);
		border: 0;
		border-radius: var(--radius);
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

	.node :global(.node-icon) {
		flex: none;
		color: var(--muted);
	}

	.node span {
		color: var(--muted);
		font-size: 11px;
		font-weight: 500;
	}

	.inline-link {
		font-size: 12px;
	}

	.right-col {
		min-width: 0;
	}

	.compact-toolbar {
		margin-bottom: 12px;
	}

	.foot {
		margin-top: 10px;
	}

	tr.inactive td {
		color: var(--muted);
	}

	.checks {
		display: flex;
		flex-wrap: wrap;
		gap: 20px;
		padding: 4px 0;
	}

	.subtitle {
		font-size: 13px;
	}

	.warn-banner {
		display: flex;
		align-items: flex-start;
		gap: 10px;
		padding: 10px 12px;
		border-radius: var(--radius);
		background: var(--late-soft);
		color: var(--late);
		font-size: 12px;
		font-weight: 600;
	}

	.warn-banner :global(svg) {
		flex: none;
		margin-top: 1px;
	}

	.reset-copy {
		font-size: 13px;
		color: var(--label);
		line-height: 1.5;
	}

	@media (max-width: 1360px) {
		.split {
			grid-template-columns: minmax(0, 1fr);
		}

		.tree-list {
			max-height: 240px;
		}
	}
</style>
