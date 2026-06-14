<script>
  import { goto } from "$app/navigation";
  import { pb } from "$lib/pocketbase.js";
  import { validateLogin } from "$lib/validators.js";

  let identity = $state("");
  let password = $state("");
  let errors = $state({});
  let serverError = $state("");
  let submitting = $state(false);

  async function handleSubmit(event) {
    event.preventDefault();
    serverError = "";
    errors = validateLogin({ identity, password });
    if (Object.keys(errors).length > 0) return;

    submitting = true;
    try {
      await pb.collection("users").authWithPassword(identity, password);
      await goto("/");
    } catch (e) {
      serverError = "Invalid credentials.";
    } finally {
      submitting = false;
    }
  }
</script>

<div class="mx-auto mt-16 max-w-sm rounded-lg border border-gray-200 p-6 shadow-sm">
  <h1 class="mb-4 text-2xl font-bold">Log in</h1>

  {#if serverError}
    <p class="mb-3 rounded bg-red-50 p-2 text-sm text-red-700" data-testid="server-error">{serverError}</p>
  {/if}

  <form onsubmit={handleSubmit} class="space-y-3">
    <div>
      <input class="w-full rounded border border-gray-300 p-2" placeholder="Email or username" bind:value={identity} data-testid="identity" />
      {#if errors.identity}<p class="text-sm text-red-600">{errors.identity}</p>{/if}
    </div>
    <div>
      <input class="w-full rounded border border-gray-300 p-2" placeholder="Password" type="password" bind:value={password} data-testid="password" />
      {#if errors.password}<p class="text-sm text-red-600">{errors.password}</p>{/if}
    </div>
    <button class="w-full rounded bg-blue-600 p-2 font-semibold text-white disabled:opacity-50" disabled={submitting} data-testid="submit">
      {submitting ? "Logging in..." : "Log in"}
    </button>
  </form>

  <p class="mt-4 text-sm text-gray-600">
    No account? <a class="text-blue-600" href="/signup">Sign up</a>
  </p>
</div>
