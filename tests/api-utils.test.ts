import { afterEach, describe, expect, it, vi } from "vitest";
import {
  errorResponse,
  HttpError,
  readPreferences,
  readUserName,
  requiredString,
} from "@/lib/api-utils";

describe("requiredString", () => {
  it("trims a valid string", () => {
    expect(requiredString("  SDE  ", "Role")).toBe("SDE");
  });

  it.each([undefined, null, 3, "", "   "])("rejects invalid values: %s", (value) => {
    expect(() => requiredString(value, "Role")).toThrowError(HttpError);
  });

  it("rejects strings over the configured limit", () => {
    expect(() => requiredString("abcd", "Role", 3)).toThrow(
      "Role must be 3 characters or fewer.",
    );
  });
});

describe("readPreferences", () => {
  const validInput = { company: "TCS", role: "SDE" };

  it("defaults the user name and week", () => {
    expect(readPreferences(validInput)).toMatchObject({
      userName: "Guest",
      company: { name: "TCS" },
      role: "SDE",
      week: 1,
    });
  });

  it("uses the guest name when the supplied name is blank", () => {
    expect(
      readPreferences({ ...validInput, userName: "   " }).userName,
    ).toBe("Guest");
  });

  it("trims names and accepts valid week values", () => {
    expect(
      readPreferences({ ...validInput, userName: "  Alex ", week: "4" }),
    ).toMatchObject({ userName: "Alex", week: 4 });
  });

  it.each([null, ""])("defaults an unset week value: %s", (week) => {
    expect(readPreferences({ ...validInput, week }).week).toBe(1);
  });

  it("rejects unsupported companies", () => {
    expect(() => readPreferences({ ...validInput, company: "Unknown" })).toThrow(
      "Choose a supported company.",
    );
  });

  it("rejects a role not offered by the company", () => {
    expect(() =>
      readPreferences({ ...validInput, role: "Unlisted role" }),
    ).toThrow("Choose a role offered for the selected company.");
  });

  it.each([0, 5, "1.5", "not a week"])("rejects invalid roadmap weeks: %s", (week) => {
    expect(() => readPreferences({ ...validInput, week })).toThrow(
      "Roadmap week must be between 1 and 4.",
    );
  });

  it("rejects names longer than 80 characters", () => {
    expect(() =>
      readPreferences({ ...validInput, userName: "x".repeat(81) }),
    ).toThrow("Name must be 80 characters or fewer.");
  });
});

describe("readUserName", () => {
  it("returns a trimmed valid name", () => {
    expect(readUserName("  Alex  ")).toBe("Alex");
  });

  it.each(["", "  ", "x".repeat(81), null])("rejects invalid names: %s", (name) => {
    expect(() => readUserName(name)).toThrow("A valid name is required (1-80 characters).");
  });
});

describe("errorResponse", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("preserves client error messages and status codes", async () => {
    const response = errorResponse(new HttpError("Bad input.", 422));
    expect(response.status).toBe(422);
    await expect(response.json()).resolves.toEqual({ error: "Bad input." });
  });

  it.each(["Missing DATABASE_URL", "Missing GEMINI_API_KEY"])(
    "returns service unavailable for missing configuration: %s",
    async (message) => {
      const response = errorResponse(new Error(message));
      expect(response.status).toBe(503);
      await expect(response.json()).resolves.toEqual({ error: message });
    },
  );

  it("logs unexpected errors and returns a generic server response", async () => {
    const logError = vi.spyOn(console, "error").mockImplementation(() => {});
    const error = new Error("internal details");
    const response = errorResponse(error);
    expect(logError).toHaveBeenCalledWith(error);
    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: "Unexpected server error. Check the deployment logs.",
    });
  });
});
