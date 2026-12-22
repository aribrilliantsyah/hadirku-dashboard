<script lang="ts">
	import { page } from '$app/state';
	import { session } from '#lib/session.svelte.js';
	import { roleLabel } from '#lib/format.js';
	import Avatar from './Avatar.svelte';
	import {
		LayoutDashboard,
		Clock,
		FileText,
		Network,
		Timer,
		ListChecks,
		Users,
		ChartColumn,
		Building2,
		UserPlus,
		LogOut
	} from '@lucide/svelte';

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
					{ href: '/kantor', label: 'Pengaturan kantor', icon: Building2 }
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
		<img src="/hadirku-wordmark.png" width="122" height="36" alt="Hadirku" />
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
		<div class="me">
			<a class="who" href="/akun" onclick={onnavigate} aria-current={active('/akun') ? 'page' : undefined}>
				<Avatar name={session.me.name} dark size={34} />
				<span>
					<strong>{session.me.name}</strong>
					<small>{subtitle}</small>
				</span>
			</a>
			<button class="logout" type="button" aria-label="Keluar" title="Keluar" onclick={() => session.logout()}>
				<LogOut size={18} />
			</button>
		</div>
	{/if}
</nav>

<style>
	nav {
		display: flex;
		flex-direction: column;
		height: 100%;
		padding: 20px 12px 12px;
	}

	.brand {
		display: block;
		align-self: flex-start;
		padding: 0 10px 18px;
	}

	.brand img {
		display: block;
		height: 36px;
		width: auto;
	}

	.groups {
		flex: 1;
		overflow-y: auto;
		display: grid;
		align-content: start;
		gap: 14px;
	}

	header {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		padding: 0 10px 4px;
	}

	h2 {
		font-size: 12px;
		font-weight: 700;
		color: var(--ink);
	}

	header span {
		font-size: 11px;
		color: var(--muted);
	}

	ul {
		list-style: none;
		margin: 0;
		padding: 0;
	}

	li a {
		display: flex;
		align-items: center;
		gap: 10px;
		min-height: 36px;
		padding: 0 10px;
		border-radius: var(--r);
		color: var(--ink);
		font-weight: 500;
	}

	li a:hover {
		background: var(--mist);
		text-decoration: none;
	}

	li a[aria-current='page'] {
		background: var(--blue-soft);
		color: var(--blue);
		font-weight: 700;
	}

	.label {
		flex: 1;
	}

	.count {
		min-width: 20px;
		padding: 0 6px;
		border-radius: 999px;
		background: var(--blue);
		color: var(--white);
		font-size: 11px;
		font-weight: 800;
		text-align: center;
		line-height: 18px;
	}

	.me {
		display: flex;
		align-items: center;
		gap: 4px;
		margin-top: 12px;
		padding: 8px;
		border-radius: var(--r-lg);
		background: var(--mist);
	}

	.who {
		flex: 1;
		min-width: 0;
		display: flex;
		align-items: center;
		gap: 10px;
		color: var(--ink);
		font-weight: 400;
		border-radius: var(--r);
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
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.who small {
		display: block;
		font-size: 11px;
		color: var(--muted);
	}

	.logout {
		flex: none;
		display: grid;
		place-items: center;
		width: 34px;
		height: 34px;
		border: 0;
		border-radius: var(--r-sm);
		background: none;
		color: var(--muted);
		cursor: pointer;
	}

	.logout:hover {
		background: var(--white);
		color: var(--ink);
	}
</style>
