<script>
  import { goto } from "$app/navigation";
  import { pb } from "$lib/pocketbase.js";
  import { validateSignup } from "$lib/validators.js";

  let username = $state("");
  let email = $state("");
  let password = $state("");
  let passwordConfirm = $state("");
  let errors = $state({});
  let serverError = $state("");
  let submitting = $state(false);

  async function handleSubmit(event) {
    event.preventDefault();
    serverError = "";
    errors = validateSignup({ username, email, password, passwordConfirm });
    if (Object.keys(errors).length > 0) return;

    submitting = true;
    try {
      await pb.collection("users").create({
        username,
        email,
        password,
        passwordConfirm,
        name: username,
        emailVisibility: true,
      });
      await pb.collection("users").authWithPassword(email, password);
      await goto("/");
    } catch (e) {
      serverError = e?.message || "Signup failed.";
    } finally {
      submitting = false;
    }
  }
</script>

<div class="mx-auto mt-16 max-w-sm rounded-lg border border-gray-200 p-6 shadow-sm">
  <h1 class="mb-4 text-2xl font-bold">Create account</h1>

  {#if serverError}
    <p class="mb-3 rounded bg-red-50 p-2 text-sm text-red-700" data-testid="server-error">{serverError}</p>
  {/if}

  <form onsubmit={handleSubmit} class="space-y-3">
    <div>
      <input class="w-full rounded border border-gray-300 p-2" placeholder="Username" bind:value={username} data-testid="username" />
      {#if errors.username}<p class="text-sm text-red-600">{errors.username}</p>{/if}
    </div>
    <div>
      <input class="w-full rounded border border-gray-300 p-2" placeholder="Email" type="email" bind:value={email} data-testid="email" />
      {#if errors.email}<p class="text-sm text-red-600">{errors.email}</p>{/if}
    </div>
    <div>
      <input class="w-full rounded border border-gray-300 p-2" placeholder="Password" type="password" bind:value={password} data-testid="password" />
      {#if errors.password}<p class="text-sm text-red-600">{errors.password}</p>{/if}
    </div>
    <div>
      <input class="w-full rounded border border-gray-300 p-2" placeholder="Confirm password" type="password" bind:value={passwordConfirm} data-testid="passwordConfirm" />
      {#if errors.passwordConfirm}<p class="text-sm text-red-600">{errors.passwordConfirm}</p>{/if}
    </div>
    <button class="w-full rounded bg-blue-600 p-2 font-semibold text-white disabled:opacity-50" disabled={submitting} data-testid="submit">
      {submitting ? "Creating..." : "Sign up"}
    </button>
  </form>

  <p class="mt-4 text-sm text-gray-600">
    Already have an account? <a class="text-blue-600" href="/login">Log in</a>
  </p>
</div>
