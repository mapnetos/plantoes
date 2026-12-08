import { describe, expect, it } from "vitest";
import { REFERRER_POLICY } from "../src/middleware/security";

describe("política de referrer", () => {
  it("usa same-origin para preservar o Origin em POSTs de formulário", () => {
    // O Chrome envia "Origin: null" em formulários quando a política é "no-referrer",
    // o que fazia o login ser recusado com CSRF_ORIGIN.
    expect(REFERRER_POLICY).toBe("same-origin");
  });
});
