import { describe, it, expect } from "vitest";
import { validateSignup, validateLogin } from "../../src/lib/validators.js";

describe("validateSignup", () => {
  it("returns no errors for valid input", () => {
    const errors = validateSignup({ username: "alice", email: "a@b.com", password: "password123", passwordConfirm: "password123" });
    expect(errors).toEqual({});
  });

  it("requires a username of at least 3 chars", () => {
    const errors = validateSignup({ username: "ab", email: "a@b.com", password: "password123", passwordConfirm: "password123" });
    expect(errors.username).toBeDefined();
  });

  it("rejects an invalid email", () => {
    const errors = validateSignup({ username: "alice", email: "not-an-email", password: "password123", passwordConfirm: "password123" });
    expect(errors.email).toBeDefined();
  });

  it("requires password of at least 8 chars", () => {
    const errors = validateSignup({ username: "alice", email: "a@b.com", password: "short", passwordConfirm: "short" });
    expect(errors.password).toBeDefined();
  });

  it("requires matching password confirmation", () => {
    const errors = validateSignup({ username: "alice", email: "a@b.com", password: "password123", passwordConfirm: "different1" });
    expect(errors.passwordConfirm).toBeDefined();
  });
});

describe("validateLogin", () => {
  it("returns no errors for valid input", () => {
    expect(validateLogin({ identity: "a@b.com", password: "password123" })).toEqual({});
  });

  it("requires identity and password", () => {
    const errors = validateLogin({ identity: "", password: "" });
    expect(errors.identity).toBeDefined();
    expect(errors.password).toBeDefined();
  });
});
