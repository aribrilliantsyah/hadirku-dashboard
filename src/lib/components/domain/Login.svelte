<script lang="ts">
	import { goto } from '$app/navigation';
	import { session } from '#lib/state/session.svelte.js';
	import { Action } from '#lib/state/resource.svelte.js';

	let username = $state('');
	let password = $state('');
	const act = new Action();

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		if (await act.run(() => session.login(username.trim(), password))) await goto('/');
	}
</script>

<main class="login">
	<form class="card" onsubmit={submit}>
		<img src="/hadirku-wordmark.png" width="150" height="44" alt="Hadirku" />
		<div>
			<h1>Masuk ke dashboard</h1>
			<p class="muted">Pakai akun Hadirku yang sama dengan aplikasi mobile.</p>
		</div>

		{#if act.error}
			<div class="notice error" role="alert">{act.error}</div>
		{/if}

		<label class="field">
			Username
			<input name="username" autocomplete="username" required maxlength="128" bind:value={username} />
		</label>
		<label class="field">
			Sandi
			<input name="password" type="password" autocomplete="current-password" required maxlength="72" bind:value={password} />
		</label>

		<button class="btn primary" type="submit" disabled={act.busy}>{act.busy ? 'Memeriksa…' : 'Masuk'}</button>

		<p class="muted small">Lupa sandi? Pulihkan lewat aplikasi mobile atau minta admin mengatur ulang.</p>
	</form>
</main>

<style>
	.login {
		min-height: 100vh;
		display: grid;
		place-items: center;
		padding: 24px 16px;
		background: var(--mist);
	}

	form {
		width: min(400px, 100%);
		display: grid;
		gap: 16px;
		padding: 32px;
		border-radius: var(--radius);
	}

	img {
		height: 44px;
		width: auto;
	}

	h1 {
		font-size: 22px;
		font-weight: 800;
		line-height: 1.25;
		margin-bottom: 4px;
	}

	form > div p {
		font-size: 13px;
	}

	input {
		min-height: 45px;
	}

	.btn {
		min-height: 45px;
		border-radius: var(--radius);
		font-size: 15px;
	}
</style>
