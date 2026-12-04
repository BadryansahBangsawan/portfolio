import { describe, expect, test } from "bun:test";

import { safeAvatar, safeName } from "@/lib/chat";

describe("safeAvatar", () => {
  test("keeps Google and GitHub profile photos", () => {
    expect(safeAvatar("https://lh3.googleusercontent.com/a/ACg8x=s96-c")).toBe("https://lh3.googleusercontent.com/a/ACg8x=s96-c");
    expect(safeAvatar("https://avatars.githubusercontent.com/u/1?v=4")).toBe("https://avatars.githubusercontent.com/u/1?v=4");
  });

  test("drops other hosts, schemes and look-alikes", () => {
    expect(safeAvatar("https://attacker.example/beacon.png")).toBeNull();
    expect(safeAvatar("http://lh3.googleusercontent.com/a/x")).toBeNull();
    expect(safeAvatar("https://lh3.googleusercontent.com.attacker.example/x")).toBeNull();
    expect(safeAvatar("javascript:alert(1)")).toBeNull();
    expect(safeAvatar(null)).toBeNull();
    expect(safeAvatar("")).toBeNull();
  });
});

describe("safeName", () => {
  test("trims and caps at 60 characters", () => {
    expect(safeName("  Ana  ")).toBe("Ana");
    expect(safeName("x".repeat(5000))).toHaveLength(60);
  });

  test("falls back when empty", () => {
    expect(safeName("   ")).toBe("Guest");
  });
});
