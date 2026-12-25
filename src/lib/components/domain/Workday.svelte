<script lang="ts">
	// Identity motif from DESIGN.md: the rounded bar of the H in the logo, drawn
	// as the working day from office start to end with a mark for now.
	let {
		starts,
		ends,
		checkIn,
		checkOut,
		onBlue = false,
		labels = true,
		tone = 'blue',
		showNow = false,
		now = Date.now()
	}: {
		starts: string;
		ends: string;
		checkIn: string | null;
		checkOut: string | null;
		onBlue?: boolean;
		labels?: boolean;
		tone?: 'blue' | 'late' | 'missing' | 'idle';
		showNow?: boolean;
		now?: number;
	} = $props();

	function minutesOfDay(ts: number) {
		const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
			.format(ts)
			.split(':')
			.map(Number);
		return p[0] * 60 + p[1];
	}
	const hm = (s: string) => {
		const [h, m] = s.split(':').map(Number);
		return h * 60 + m;
	};

	let start = $derived(hm(starts));
	let end = $derived(hm(ends));
	let mid = $derived(Math.round((start + end) / 2 / 60) * 60);
	let pct = (m: number) => Math.min(100, Math.max(0, ((m - start) / (end - start)) * 100));
	let nowPct = $derived(pct(minutesOfDay(now)));
	let fill = $derived.by(() => {
		if (!checkIn) return null;
		const from = pct(minutesOfDay(new Date(checkIn).getTime()));
		const to = pct(checkOut ? minutesOfDay(new Date(checkOut).getTime()) : minutesOfDay(now));
		return { from, width: Math.max(0, to - from), open: !checkOut };
	});
	const fmt = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}.${String(m % 60).padStart(2, '0')}`;
</script>

<div class={['workday', tone, { 'on-blue': onBlue }]}>
	<div class="track" role="img" aria-label={checkIn ? `Jam kerja ${starts} sampai ${ends}` : 'Belum absen'}>
		{#if fill}
			<span class="fill" style:left="{fill.from}%" style:width="{fill.width}%"></span>
			{#if fill.open}<span class="now" style:left="{fill.from + fill.width}%"></span>{/if}
		{:else if tone === 'missing'}
			<span class="missing-dot"></span>
			{#if showNow}<span class="now" style:left="{nowPct}%"></span>{/if}
		{:else if showNow}
			<span class="now" style:left="{nowPct}%"></span>
		{/if}
	</div>
	{#if labels}
		<div class="scale" aria-hidden="true">
			<span>{fmt(start)}</span><span>{fmt(mid)}</span><span>{fmt(end)}</span>
		</div>
	{/if}
</div>

<style>
	.workday {
		width: 100%;
		min-width: 80px;
	}

	.track {
		position: relative;
		height: 8px;
		border-radius: var(--radius);
		background: var(--off-soft);
	}

	.fill {
		position: absolute;
		top: 0;
		bottom: 0;
		min-width: 8px;
		border-radius: var(--radius);
		background: var(--blue);
	}

	.late .fill {
		background: var(--late);
	}

	.missing-dot {
		position: absolute;
		top: 0;
		left: 0;
		width: 8px;
		height: 8px;
		border-radius: var(--radius);
		background: var(--error);
	}

	.now {
		position: absolute;
		top: -4px;
		width: 3px;
		height: 16px;
		margin-left: -1.5px;
		border-radius: var(--radius);
		background: var(--ink);
	}

	.scale {
		display: flex;
		justify-content: space-between;
		margin-top: 5px;
		font-size: 11px;
		font-weight: 500;
		color: var(--muted);
		font-variant-numeric: tabular-nums;
	}

	.on-blue .track {
		background: rgb(255 255 255 / 0.25);
	}

	.on-blue .fill {
		background: var(--white);
	}

	.on-blue .now {
		background: var(--white);
	}

	.on-blue .scale {
		color: #d6e2fc;
	}
</style>
