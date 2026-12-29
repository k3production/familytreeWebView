<script lang="ts">
	interface Props {
		copyright: string;
		contactInfo: string;
		contactEmail: string;
	}

	let { copyright, contactInfo, contactEmail }: Props = $props();
</script>

<footer
	class="border-t-2 border-brand-border bg-brand-card px-4 py-4 text-center text-base leading-relaxed text-brand-muted sm:px-6 lg:px-8"
>
	<div class="flex flex-col items-center justify-center gap-1">
		<p class="font-medium text-brand-ink">{copyright}</p>

		<div class="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
			{#if contactInfo}
				<span>{contactInfo}</span>
			{/if}
			{#if contactEmail}
				<a
					href="mailto:{contactEmail}"
					class="inline-flex min-h-12 items-center gap-2 rounded-lg font-semibold text-brand-primary underline underline-offset-4 hover:text-brand-primary-hover focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-hidden"
				>
					<i class="bi bi-envelope text-lg leading-none" aria-hidden="true"></i>
					<span>{contactEmail}</span>
				</a>
			{/if}
		</div>
	</div>
</footer>
