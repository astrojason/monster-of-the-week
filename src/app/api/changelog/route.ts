import { NextResponse } from "next/server";
import pkg from "../../../../package.json";

export function GET() {
  return NextResponse.json({ version: pkg.version, entries: JSON.parse(process.env.CHANGELOG!) });
}
