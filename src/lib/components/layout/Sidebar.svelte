<script lang="ts">
	import { page } from '$app/state';
	import { session } from '#lib/state/session.svelte.js';
	import { roleLabel } from '#lib/utils/format.js';
	import Avatar from '#lib/components/ui/Avatar.svelte';
	import {
		LayoutDashboard,
		Clock,
		FileText,
		Network,
		Timer,
		ListChecks,
		Users,
		ChartColumn,
		BuildingComplex,
		UserPlus,
		LogOut
	} from '#lib/components/ui/icons.js';

	let { onnavigate }: { onnavigate?: () => void } = $props();

	// Groups say who can see them, matching the access rules of Hadirku API.
	let groups = $derived(
		[
			{
				title: 'Saya',
				who: 'Semua karyawan',
				show: true,
				items: [
					{ href: '/', label: 'Beranda', icon: LayoutDashboard },
					{ href: '/presensi', label: 'Presensi saya', icon: Clock },
					{ href: '/pengajuan', label: 'Pengajuan saya', icon: FileText }
				]
			},
			{
				title: 'Tim',
				who: 'Atasan',
				show: session.leads,
				items: [
					{ href: '/tim', label: 'Tim saya', icon: Network },
					{ href: '/tim/lembur', label: 'Lembur tim', icon: Timer }
				]
			},
			{
				title: 'Persetujuan',
				who: 'Atasan, HRD',
				show: session.approves,
				items: [{ href: '/persetujuan', label: 'Perlu persetujuan', icon: ListChecks, count: session.pending }]
			},
			{
				title: 'Kelola',
				who: 'HRD, Admin',
				show: session.manager,
				items: [
					{ href: '/kehadiran', label: 'Kehadiran hari ini', icon: Users },
					{ href: '/rekap', label: 'Rekap & laporan', icon: ChartColumn },
					{ href: '/kantor', label: 'Pengaturan kantor', icon: BuildingComplex }
				]
			},
			{
				title: 'Sistem',
				who: 'Admin (IT)',
				show: session.admin,
				items: [{ href: '/pengguna', label: 'Pengguna & atasan', icon: UserPlus }]
			}
		].filter((g) => g.show)
	);

	const active = (href: string) => (href === '/' ? page.url.pathname === '/' : page.url.pathname === href);

	let subtitle = $derived(
		session.me
			? `${roleLabel[session.me.role]}, ${session.me?.supervisor_name ? `atasan ${session.me!.supervisor_name}` : 'tanpa atasan'}`
			: ''
	);
</script>

<nav aria-label="Menu utama">
	<a class="brand" href="/" onclick={onnavigate}>
		<img src="/hadirku-wordmark.png" width="126" height="42" alt="Hadirku" />
	</a>

	<div class="groups">
		{#each groups as g (g.title)}
			<section aria-labelledby="nav-{g.title}">
				<header>
					<h2 id="nav-{g.title}">{g.title}</h2>
					<span>{g.who}</span>
				</header>
				<ul>
					{#each g.items as item (item.href)}
						<li>
							<a href={item.href} aria-current={active(item.href) ? 'page' : undefined} onclick={onnavigate}>
								<item.icon size={18} strokeWidth={1.75} />
								<span class="label">{item.label}</span>
								{#if 'count' in item && item.count}
									<span class="count" aria-label="{item.count} menunggu">{item.count}</span>
								{/if}
							</a>
						</li>
					{/each}
				</ul>
			</section>
		{/each}
	</div>

	{#if session.me}
		<div class={['me', { active: active('/akun') }]}>
			<a class="who" href="/akun" onclick={onnavigate} aria-current={active('/akun') ? 'page' : undefined}>
				<Avatar name={session.me.name} dark={!active('/akun')} accent={active('/akun')} size={32} />
				<span>
					<strong>{session.me.name}</strong>
					<small>{subtitle}</small>
				</span>
			</a>
			<button class="logout" type="button" aria-label="Keluar" title="Keluar" onclick={() => session.logout()}>
				<LogOut size={16} strokeWidth={1.75} />
			</button>
		</div>
	{/if}
</nav>

<style>
	nav {
		display: flex;
		flex-direction: column;
		height: 100%;
		padding: 18px 12px 16px;
	}

	.brand {
		display: block;
		align-self: flex-start;
		padding: 0 8px 6px;
	}

	.brand img {
		display: block;
		height: 42px;
		width: auto;
	}

	.groups {
		flex: 1;
		overflow-y: auto;
		display: grid;
		align-content: start;
		gap: 1px;
	}

	header {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		padding: 14px 10px 4px;
	}

	h2 {
		font-size: 12px;
		font-weight: 700;
		color: var(--label);
	}

	header span {
		font-size: 11px;
		font-weight: 500;
		color: var(--muted);
	}

	ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 2px;
	}

	li a {
		display: flex;
		align-items: center;
		gap: 10px;
		min-height: 36px;
		padding: 0 10px;
		border-radius: var(--radius);
		color: var(--ink);
		font-size: 13px;
		font-weight: 500;
	}

	li a :global(svg) {
		flex: none;
		color: var(--label);
	}

	li a:hover {
		background: var(--mist);
		text-decoration: none;
	}

	li a[aria-current='page'] {
		background: var(--blue-soft);
		color: var(--blue-ink);
		font-weight: 700;
	}

	li a[aria-current='page'] :global(svg) {
		color: var(--blue-ink);
	}

	.label {
		flex: 1;
	}

	.count {
		min-width: 21px;
		padding: 2px 7px;
		border-radius: var(--radius);
		background: var(--blue);
		color: var(--white);
		font-size: 11px;
		font-weight: 700;
		text-align: center;
		line-height: 14px;
	}

	.me {
		display: flex;
		align-items: center;
		gap: 6px;
		margin-top: 12px;
		padding: 10px;
		border: 1px solid transparent;
		border-radius: var(--radius);
		background: var(--mist);
		transition: background-color 0.12s ease, border-color 0.12s ease;
	}

	.me.active {
		background: var(--blue-soft);
		border-color: var(--blue);
	}

	.who {
		flex: 1;
		min-width: 0;
		display: flex;
		align-items: center;
		gap: 10px;
		color: var(--ink);
		font-weight: 400;
		border-radius: var(--radius);
	}

	.who:hover {
		text-decoration: none;
	}

	.who > span {
		min-width: 0;
	}

	.who strong {
		display: block;
		font-size: 13px;
		font-weight: 700;
		line-height: 1.25;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.me.active .who strong {
		color: var(--blue-ink);
	}

	.who small {
		display: block;
		font-size: 11px;
		color: var(--muted);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.logout {
		flex: none;
		display: grid;
		place-items: center;
		width: 30px;
		height: 30px;
		border: 0;
		border-radius: var(--radius);
		background: none;
		color: var(--muted);
		cursor: pointer;
	}

	.logout:hover {
		background: var(--white);
		color: var(--ink);
	}
</style>
