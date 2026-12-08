import { NextResponse } from "next/server";

export async function GET() {
  const databaseConfigured = Boolean(process.env.DATABASE_URL?.trim());
  const geminiConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
  return NextResponse.json({
    databaseConfigured,
    geminiConfigured,
    demoMode: !databaseConfigured || !geminiConfigured,
  });
}
