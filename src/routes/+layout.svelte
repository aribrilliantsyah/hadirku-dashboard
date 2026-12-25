<script lang="ts">
	import '@fontsource-variable/plus-jakarta-sans';
	import '../app.css';
	import { afterNavigate } from '$app/navigation';
	import { session } from '#lib/state/session.svelte.js';
	import Sidebar from '#lib/components/layout/Sidebar.svelte';
	import Login from '#lib/components/domain/Login.svelte';
	import { Menu } from '#lib/components/ui/icons.js';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
	let menuOpen = $state(false);

	$effect(() => {
		session.load();
	});

	// The badge on "Perlu persetujuan" follows decisions made on any page.
	afterNavigate(() => {
		if (session.me) session.refreshPending().catch(() => {});
	});
</script>

<svelte:head>
	<link rel="icon" href="/favicon.png" />
	<title>Hadirku Dashboard</title>
</svelte:head>

{#if !session.ready}
	<p class="boot" aria-live="polite">Memuat Hadirku…</p>
{:else if !session.me}
	<Login />
{:else}
	<div class="shell">
		<header class="topbar">
			<button class="menu" type="button" aria-label="Buka menu" aria-expanded={menuOpen} onclick={() => (menuOpen = true)}>
				<Menu size={20} />
			</button>
			<img src="/hadirku-wordmark.png" width="100" height="30" alt="Hadirku" />
		</header>

		<aside class={{ open: menuOpen }}>
			<Sidebar onnavigate={() => (menuOpen = false)} />
		</aside>
		{#if menuOpen}
			<button class="scrim" type="button" aria-label="Tutup menu" onclick={() => (menuOpen = false)}></button>
		{/if}

		<main>
			<!-- Pages load data for the signed-in person; a different person gets fresh pages. -->
			{#key session.me.id}
				{@render children()}
			{/key}
		</main>
	</div>
{/if}

<svelte:window onkeydown={(e) => e.key === 'Escape' && (menuOpen = false)} />

<style>
	.boot {
		padding: 40vh 0 0;
		text-align: center;
		color: var(--muted);
	}

	.shell {
		display: grid;
		grid-template-columns: 240px minmax(0, 1fr);
		min-height: 100vh;
	}

	aside {
		position: sticky;
		top: 0;
		height: 100vh;
		background: var(--white);
		border-right: 1px solid var(--line);
	}

	main {
		padding: 22px 28px 40px;
		min-width: 0;
	}

	.topbar,
	.scrim {
		display: none;
	}

	@media (max-width: 900px) {
		.shell {
			grid-template-columns: 1fr;
		}

		.topbar {
			display: flex;
			align-items: center;
			gap: 8px;
			position: sticky;
			top: 0;
			z-index: 5;
			padding: 8px 12px;
			background: var(--white);
			border-bottom: 1px solid var(--line);
		}

		.topbar img {
			height: 30px;
			width: auto;
		}

		.menu {
			display: grid;
			place-items: center;
			width: 40px;
			height: 40px;
			border: 0;
			border-radius: var(--radius);
			background: none;
			color: var(--ink);
			cursor: pointer;
		}

		aside {
			position: fixed;
			z-index: 20;
			left: 0;
			width: 264px;
			transform: translateX(-100%);
			transition: transform 0.2s ease;
		}

		aside.open {
			transform: none;
		}

		.scrim {
			display: block;
			position: fixed;
			inset: 0;
			z-index: 10;
			border: 0;
			background: rgb(14 22 39 / 0.4);
		}

		main {
			padding: 16px 14px 32px;
		}
	}
</style>
