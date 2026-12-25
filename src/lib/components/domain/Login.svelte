<script lang="ts">
	import { goto } from '$app/navigation';
	import { IS_DEMO_MOCK_ENABLED } from '#lib/api/index.js';
	import { session } from '#lib/state/session.svelte.js';
	import { Action } from '#lib/state/resource.svelte.js';
	import { quickLoginAccounts, type DummyCredential } from '#lib/dummy/index.js';

	let username = $state('');
	let password = $state('');
	let picked = $state<DummyCredential | null>(null);
	const act = new Action();

	function chooseDemo(acc: DummyCredential) {
		username = acc.username;
		password = acc.password;
		picked = acc;
	}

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

		{#if IS_DEMO_MOCK_ENABLED}
			<div class="demo" aria-label="Pilih akun demo">
				<p class="muted small"><strong>Akun demo:</strong> isi cepat berdasarkan peran</p>
				<div class="demo-grid">
					{#each quickLoginAccounts as acc (acc.id)}
						<button
							type="button"
							class="demo-btn"
							aria-pressed={username === acc.username}
							onclick={() => chooseDemo(acc)}
						>
							<strong>{acc.quick_label}</strong>
							<span>{acc.name}</span>
						</button>
					{/each}
				</div>
				{#if picked && username === picked.username}
					<p class="muted small">{picked.quick_note}</p>
				{/if}
			</div>
		{/if}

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

	.demo {
		display: grid;
		gap: 8px;
		padding-top: 12px;
		border-top: 1px solid var(--line);
	}

	.demo-grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 8px;
	}

	.demo-btn {
		display: grid;
		gap: 2px;
		text-align: left;
		padding: 8px 10px;
		border: 1px solid var(--line);
		border-radius: var(--radius);
		background: var(--mist);
		color: var(--ink);
		font: inherit;
		cursor: pointer;
		transition: border-color 0.12s ease, background-color 0.12s ease;
	}

	.demo-btn:hover {
		border-color: #b9c3d3;
	}

	.demo-btn[aria-pressed='true'] {
		border-color: var(--blue);
		background: var(--blue-soft);
	}

	.demo-btn strong {
		font-size: 13px;
		font-weight: 700;
	}

	.demo-btn span {
		font-size: 12px;
		color: var(--muted);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
</style>
