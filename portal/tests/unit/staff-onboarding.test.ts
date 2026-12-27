import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = {
  getUser: vi.fn(),
  getClaims: vi.fn(),
  updateUser: vi.fn(),
  signInWithPassword: vi.fn(),
  signOut: vi.fn(),
};
const profile = {
  full_name: "Synthetic staff",
  is_active: true,
  user_roles: [{ roles: { name: "content_editor" } }],
};
const query = {
  select: () => query,
  eq: () => query,
  maybeSingle: async () => ({ data: profile, error: null }),
};

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({ auth, from: () => query }),
}));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
  unstable_rethrow: () => {},
}));

const { requireStaff, requireStaffPage } = await import("@/lib/auth/staff");
const { updatePassword } = await import("@/modules/authentication/actions");

const session = (...amr: unknown[]) =>
  auth.getClaims.mockResolvedValue({ data: { claims: { amr } }, error: null });
const passwords = (password: string, confirm = password) => {
  const form = new FormData();
  form.set("password", password);
  form.set("confirm", confirm);
  return form;
};

beforeEach(() => {
  vi.clearAllMocks();
  const user = { id: "u1", email: "staff@test.local" };
  auth.getUser.mockResolvedValue({ data: { user }, error: null });
  auth.updateUser.mockResolvedValue({ data: { user }, error: null });
  auth.signInWithPassword.mockResolvedValue({ data: {}, error: null });
  auth.signOut.mockResolvedValue({ error: null });
});

describe("password setup before the panel opens", () => {
  it.each(["invite", "recovery", "otp", "magiclink"])(
    "holds a session opened by an emailed link (%s)",
    async (method) => {
      session({ method, timestamp: 1 });
      await expect(requireStaffPage()).rejects.toThrow("redirect:/admin/reset-password");
      await expect(requireStaff("cms:edit")).rejects.toThrow("Create your password");
    },
  );

  it("holds a session whose token cannot be verified", async () => {
    auth.getClaims.mockResolvedValue({ data: null, error: new Error("bad signature") });
    await expect(requireStaffPage()).rejects.toThrow("redirect:/admin/reset-password");
  });

  it.each([[{ method: "password", timestamp: 1 }], ["password"]])(
    "lets a password session in with its own role",
    async (entry) => {
      session(entry);
      expect((await requireStaffPage()).roles).toEqual(["content_editor"]);
      await expect(requireStaffPage("users:manage")).rejects.toThrow(
        "redirect:/admin/unauthorised",
      );
      await expect(requireStaff("users:manage")).rejects.toThrow("permission");
    },
  );
});

describe("saving the password", () => {
  it("starts a password session, then ends the others", async () => {
    const result = await updatePassword(passwords("a-long-password"));
    expect(result).toMatchObject({ ok: true, redirectTo: "/admin/dashboard" });
    expect(auth.signInWithPassword).toHaveBeenCalledWith({
      email: "staff@test.local",
      password: "a-long-password",
    });
    expect(auth.signOut).toHaveBeenCalledWith({ scope: "others" });
  });

  it("sends the person to sign in when the new session cannot start", async () => {
    auth.signInWithPassword.mockResolvedValue({ data: {}, error: { status: 429 } });
    const result = await updatePassword(passwords("a-long-password"));
    expect(result).toMatchObject({ ok: true, redirectTo: "/admin/login" });
    expect(auth.signOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("refuses a short or mismatched password without calling Supabase", async () => {
    expect((await updatePassword(passwords("short"))).ok).toBe(false);
    expect((await updatePassword(passwords("a-long-password", "another-password"))).ok).toBe(false);
    expect(auth.updateUser).not.toHaveBeenCalled();
  });
});
