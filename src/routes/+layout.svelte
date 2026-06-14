<script>
	import "./layout.css";
	import { page } from "$app/stores";
	import { currentUser, logout } from "$lib/stores/auth.js";
	import { goto } from "$app/navigation";

	let { children } = $props();

	let isAuthPage = $derived($page.url.pathname === "/login" || $page.url.pathname === "/signup");

	async function handleLogout() {
		logout();
		await goto("/login");
	}
</script>

{#if !isAuthPage}
	<nav class="flex items-center justify-between border-b border-gray-200 bg-white px-4 py-3">
		<a href="/" class="text-xl font-bold text-blue-600">facebook-clone</a>
		{#if $currentUser}
			<div class="flex items-center gap-3 text-sm">
				<span data-testid="nav-username">{$currentUser.username}</span>
				<button class="rounded bg-gray-100 px-3 py-1" onclick={handleLogout} data-testid="logout">Log out</button>
			</div>
		{/if}
	</nav>
{/if}

<main>
	{@render children()}
</main>
