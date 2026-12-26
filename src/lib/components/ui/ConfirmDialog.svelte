<script lang="ts">
	import { TriangleAlert, X } from '#lib/components/ui/icons.js';

	export interface ConfirmDetail {
		label: string;
		value: string;
		wide?: boolean;
	}

	interface Props {
		open: boolean;
		title: string;
		message: string;
		description?: string;
		details?: ConfirmDetail[];
		confirmLabel?: string;
		cancelLabel?: string;
		busyLabel?: string;
		busy?: boolean;
		tone?: 'danger' | 'warn' | 'primary';
		onconfirm: () => void | Promise<void>;
	}

	let {
		open = $bindable(false),
		title,
		message,
		description = '',
		details = [],
		confirmLabel = 'Ya, lanjutkan',
		cancelLabel = 'Kembali',
		busyLabel = 'Memproses…',
		busy = false,
		tone = 'danger',
		onconfirm
	}: Props = $props();

	const uid = $props.id();
	const titleId = `${uid}-title`;
	const descId = `${uid}-desc`;
	let dialog: HTMLDialogElement;
	let cancelBtn = $state<HTMLButtonElement>();

	let inlineItems = $derived(details.filter((item) => !item.wide && item.value.length <= 34));
	let blockItems = $derived(details.filter((item) => item.wide || item.value.length > 34));

	$effect(() => {
		if (open && !dialog.open) {
			dialog.showModal();
			// Focus the safe cancel button first so accidental Enter cannot trigger destructive actions.
			cancelBtn?.focus();
		}
		if (!open && dialog.open) dialog.close();
	});

	function close() {
		if (busy) return;
		open = false;
	}

	function onBackdropClick(e: MouseEvent) {
		if (e.target === dialog) close();
	}

	function onCancelEvent(e: Event) {
		if (busy) e.preventDefault();
	}
</script>

<dialog
	bind:this={dialog}
	role="alertdialog"
	aria-modal="true"
	aria-labelledby={titleId}
	aria-describedby={descId}
	onclose={() => (open = false)}
	oncancel={onCancelEvent}
	onclick={onBackdropClick}
>
	<div class="box">
		<div class="head">
			<div class={['badge', tone]} aria-hidden="true">
				<TriangleAlert size={20} strokeWidth={2} />
			</div>
			<div class="head-copy">
				<h2 id={titleId}>{title}</h2>
				<p id={descId} class="msg">{message}</p>
			</div>
			<button class="close" type="button" aria-label="Tutup dialog" disabled={busy} onclick={close}>
				<X size={18} strokeWidth={1.75} />
			</button>
		</div>

		{#if details.length}
			<div class="meta">
				{#if inlineItems.length}
					<dl class="meta-rows">
						{#each inlineItems as item (item.label)}
							<div class="meta-row">
								<dt>{item.label}</dt>
								<dd>{item.value}</dd>
							</div>
						{/each}
					</dl>
				{/if}
				{#if inlineItems.length && blockItems.length}
					<hr class="meta-divider" />
				{/if}
				{#if blockItems.length}
					<dl class="meta-blocks">
						{#each blockItems as item (item.label)}
							<div class="meta-block">
								<dt>{item.label}</dt>
								<dd>{item.value}</dd>
							</div>
						{/each}
					</dl>
				{/if}
			</div>
		{/if}

		{#if description}
			<p class="desc">{description}</p>
		{/if}

		<div class="footer actions end">
			<button bind:this={cancelBtn} class="btn" type="button" disabled={busy} onclick={close}>
				{cancelLabel}
			</button>
			<button
				class={['btn', tone === 'danger' ? 'danger-solid' : 'primary']}
				type="button"
				disabled={busy}
				onclick={onconfirm}
			>
				{busy ? busyLabel : confirmLabel}
			</button>
		</div>
	</div>
</dialog>

<style>
	dialog {
		width: min(480px, calc(100vw - 32px));
		padding: 0;
		border: 1px solid var(--line);
		border-radius: 16px;
		background: var(--white);
		color: var(--ink);
		box-shadow: 0 24px 48px rgb(14 22 39 / 0.18), 0 4px 12px rgb(14 22 39 / 0.06);
		overflow: visible;
	}

	dialog[open] {
		animation: pop-in 160ms cubic-bezier(0.16, 1, 0.3, 1);
	}

	dialog::backdrop {
		background: rgb(14 22 39 / 0.44);
		backdrop-filter: blur(2px);
	}

	@keyframes pop-in {
		from {
			opacity: 0;
			transform: translateY(6px) scale(0.98);
		}
		to {
			opacity: 1;
			transform: none;
		}
	}

	.box {
		display: grid;
		gap: 20px;
		padding: 26px 28px 24px;
	}

	.head {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: start;
		gap: 16px;
	}

	.badge {
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		border-radius: var(--radius);
		flex: none;
	}

	.badge.danger {
		background: var(--error-soft);
		color: var(--error);
	}

	.badge.warn {
		background: var(--late-soft);
		color: var(--late);
	}

	.badge.primary {
		background: var(--blue-soft);
		color: var(--blue);
	}

	.head-copy {
		display: grid;
		gap: 6px;
		min-width: 0;
		padding-top: 2px;
	}

	h2 {
		font-size: 18px;
		font-weight: 800;
		line-height: 1.3;
		letter-spacing: -0.01em;
		color: var(--ink);
	}

	.msg {
		font-size: 13.5px;
		font-weight: 500;
		line-height: 1.55;
		color: var(--muted);
		text-wrap: pretty;
		overflow-wrap: anywhere;
	}

	.close {
		display: grid;
		place-items: center;
		width: 34px;
		height: 34px;
		margin: -4px -8px 0 0;
		border: 0;
		border-radius: var(--radius);
		background: none;
		color: var(--muted);
		cursor: pointer;
	}

	.close:hover:not(:disabled) {
		background: var(--mist);
		color: var(--ink);
	}

	.close:disabled {
		opacity: 0.45;
		cursor: not-allowed;
	}

	.meta {
		display: grid;
		gap: 14px;
		padding: 16px 18px;
		border: 1px solid var(--line);
		border-radius: var(--radius);
		background: #f8fafd;
	}

	.meta-rows,
	.meta-blocks {
		display: grid;
		gap: 12px;
		margin: 0;
	}

	.meta-row {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 24px;
		font-size: 13.5px;
	}

	.meta-row dt {
		color: var(--muted);
		font-weight: 500;
		white-space: nowrap;
	}

	.meta-row dd {
		margin: 0;
		color: var(--ink);
		font-weight: 700;
		text-align: right;
		overflow-wrap: anywhere;
	}

	.meta-divider {
		border: 0;
		border-top: 1px solid var(--line);
		margin: 0;
	}

	.meta-block {
		display: grid;
		gap: 5px;
	}

	.meta-block dt {
		font-size: 12px;
		font-weight: 600;
		color: var(--muted);
	}

	.meta-block dd {
		margin: 0;
		font-size: 13.5px;
		font-weight: 500;
		line-height: 1.55;
		color: var(--ink);
		overflow-wrap: anywhere;
	}

	.desc {
		font-size: 13px;
		line-height: 1.6;
		color: var(--muted);
		text-wrap: pretty;
	}

	.footer {
		gap: 10px;
		padding-top: 18px;
		border-top: 1px solid var(--line);
	}

	.footer .btn {
		min-height: 42px;
		padding: 0 20px;
	}

	@media (max-width: 480px) {
		.box {
			gap: 16px;
			padding: 20px;
		}

		.meta {
			padding: 14px 16px;
		}

		.footer {
			display: grid;
			grid-template-columns: 1fr 1fr;
			padding-top: 16px;
		}
	}
</style>
