<script>
	import { currentUser } from "$lib/stores/auth.js";
</script>

<div class="mx-auto mt-8 max-w-2xl px-4">
	<h1 class="text-2xl font-bold" data-testid="home-heading">Home</h1>
	{#if $currentUser}
		<p class="mt-2 text-gray-700">Welcome back, {$currentUser.name || $currentUser.username}.</p>
	{/if}
</div>
