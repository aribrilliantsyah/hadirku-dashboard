<script lang="ts">
	import { api } from '#lib/api.js';
	import { session } from '#lib/session.svelte.js';
	import { Action } from '#lib/resource.svelte.js';
	import { roleLabel, dateLong } from '#lib/format.js';
	import Avatar from '#lib/components/Avatar.svelte';

	let current = $state('');
	let next = $state('');
	let repeat = $state('');
	const act = new Action();
	let mismatch = $derived(repeat !== '' && next !== repeat);

	async function change(e: SubmitEvent) {
		e.preventDefault();
		if (mismatch) return;
		const ok = await act.run(() => api('PUT', '/me/password', { current_password: current, new_password: next }), 'Sandi diganti.');
		if (ok) current = next = repeat = '';
	}
</script>

<div class="page-head">
	<div>
		<h1>Akun saya</h1>
		<p>Data akun diubah oleh admin. Sandi bisa Anda ganti sendiri.</p>
	</div>
</div>

{#if session.me}
	{const me = $derived(session.me)}
	<div class="cols">
		<section class="card panel">
			<div class="person head">
				<Avatar name={me.name} dark size={44} />
				<div>
					<strong>{me.name}</strong>
					<span>{me.username}{me.user_code ? `, ${me.user_code}` : ''}</span>
				</div>
			</div>
			<hr class="divider" />
			<dl>
				<div><dt>Peran</dt><dd>{roleLabel[me.role]}</dd></div>
				<div><dt>Atasan langsung</dt><dd>{session.me?.supervisor_name ?? 'Tidak ada'}</dd></div>
				<div><dt>Email</dt><dd>{me.email}</dd></div>
				<div><dt>Telepon</dt><dd>{me.phone || '-'}</dd></div>
				<div><dt>Mulai kerja</dt><dd>{me.started_work_at ? dateLong(me.started_work_at) : '-'}</dd></div>
				<div><dt>WFH</dt><dd>{me.can_wfh ? 'Diizinkan' : 'Tidak diizinkan'}</dd></div>
				<div><dt>Perangkat</dt><dd>{me.device_required ? 'Wajib ponsel terdaftar' : 'Bebas'}</dd></div>
				<div><dt>Anggota tim</dt><dd>{session.teamSize ? `${session.teamSize.toLocaleString('id-ID')} orang langsung` : 'Tidak ada'}</dd></div>
			</dl>
		</section>

		<form class="card panel stack pw-form" onsubmit={change}>
			<h2>Ganti sandi</h2>
			{#if act.error}<div class="notice error" role="alert">{act.error}</div>{/if}
			{#if act.done}<div class="notice info" role="status">{act.done}</div>{/if}
			<label class="field">
				Sandi sekarang
				<input type="password" autocomplete="current-password" required maxlength="72" bind:value={current} />
			</label>
			<label class="field">
				Sandi baru
				<input type="password" autocomplete="new-password" required minlength="12" maxlength="72" bind:value={next} />
				<span class="hint">12 sampai 72 karakter.</span>
			</label>
			<label class="field">
				Ulangi sandi baru
				<input type="password" autocomplete="new-password" required bind:value={repeat} aria-invalid={mismatch} />
				{#if mismatch}<span class="hint error">Sandi baru belum sama.</span>{/if}
			</label>
			<button class="btn primary submit-btn" type="submit" disabled={act.busy || mismatch}>{act.busy ? 'Menyimpan…' : 'Ganti sandi'}</button>
		</form>
	</div>
{/if}

<style>
	.cols {
		display: grid;
		grid-template-columns: minmax(0, 1.68fr) minmax(300px, 420px);
		gap: 16px;
		align-items: start;
	}

	.panel {
		padding: 22px;
	}

	.pw-form {
		gap: 14px;
	}

	.pw-form h2 {
		font-size: 16px;
		font-weight: 800;
	}

	.head {
		gap: 12px;
	}

	.head strong {
		font-size: 17px;
		font-weight: 800;
	}

	.head span {
		font-size: 13px;
	}

	.divider {
		border: 0;
		border-top: 1px solid var(--line);
		margin: 16px 0;
	}

	dl {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 16px;
		margin: 0;
	}

	dl > div {
		display: grid;
		gap: 3px;
	}

	dt {
		font-size: 12px;
		color: var(--muted);
	}

	dd {
		margin: 0;
		font-size: 14px;
		font-weight: 600;
		overflow-wrap: anywhere;
	}

	.submit-btn {
		min-height: 43px;
		border-radius: var(--r-card);
		font-size: 15px;
	}

	.hint.error {
		color: var(--error);
	}

	@media (max-width: 900px) {
		.cols {
			grid-template-columns: 1fr;
		}
	}
</style>
