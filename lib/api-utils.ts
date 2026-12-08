import { NextResponse } from "next/server";
import { companies } from "@/lib/companies";

export class HttpError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export function requiredString(
  value: unknown,
  field: string,
  maxLength = 4000,
): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new HttpError(`${field} is required.`, 400);
  }
  const result = value.trim();
  if (result.length > maxLength) {
    throw new HttpError(`${field} must be ${maxLength} characters or fewer.`, 400);
  }
  return result;
}

export function readPreferences(input: Record<string, unknown>) {
  const userName = typeof input.userName === "string" ? input.userName.trim() : "Guest";
  if (userName.length > 80) {
    throw new HttpError("Name must be 80 characters or fewer.", 400);
  }

  const companyName = requiredString(input.company, "Company", 100);
  const role = requiredString(input.role, "Role", 100);
  const company = companies.find((item) => item.name === companyName);
  if (!company) {
    throw new HttpError("Choose a supported company.", 400);
  }
  if (!company.role_types.includes(role)) {
    throw new HttpError("Choose a role offered for the selected company.", 400);
  }
  const week =
    input.week === undefined || input.week === null || input.week === ""
      ? 1
      : Number(input.week);
  if (!Number.isInteger(week) || week < 1 || week > 4) {
    throw new HttpError("Roadmap week must be between 1 and 4.", 400);
  }

  return {
    userName: userName || "Guest",
    company,
    role,
    week,
  };
}

export function readUserName(value: unknown): string {
  const userName = typeof value === "string" ? value.trim() : "";
  if (!userName || userName.length > 80) {
    throw new HttpError("A valid name is required (1-80 characters).", 400);
  }
  return userName;
}

export function errorResponse(error: unknown) {
  if (error instanceof HttpError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof Error && error.message.startsWith("Missing DATABASE_URL")) {
    return NextResponse.json({ error: error.message }, { status: 503 });
  }
  if (error instanceof Error && error.message.startsWith("Missing GEMINI_API_KEY")) {
    return NextResponse.json({ error: error.message }, { status: 503 });
  }
  console.error(error);
  return NextResponse.json(
    {
      error: "Unexpected server error. Check the deployment logs.",
    },
    { status: 500 },
  );
}
