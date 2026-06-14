import PocketBase from "pocketbase";

const URL = process.env.PB_URL || "http://127.0.0.1:8090";
const ADMIN_EMAIL = process.env.PB_ADMIN_EMAIL || "admin@example.com";
const ADMIN_PASSWORD = process.env.PB_ADMIN_PASSWORD || "password123";

const SAMPLE_USERS = [
  { username: "alice", name: "Alice Nguyen", email: "alice@example.com", password: "password123" },
  { username: "bob", name: "Bob Tran", email: "bob@example.com", password: "password123" },
  { username: "carol", name: "Carol Le", email: "carol@example.com", password: "password123" },
];

async function main() {
  const pb = new PocketBase(URL);
  await pb.collection("_superusers").authWithPassword(ADMIN_EMAIL, ADMIN_PASSWORD);

  for (const u of SAMPLE_USERS) {
    try {
      await pb.collection("users").create({
        username: u.username,
        name: u.name,
        email: u.email,
        password: u.password,
        passwordConfirm: u.password,
        emailVisibility: true,
      });
      console.log(`created user: ${u.username}`);
    } catch (e) {
      console.log(`skip ${u.username}: ${e.message}`);
    }
  }
  console.log("seed done");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
