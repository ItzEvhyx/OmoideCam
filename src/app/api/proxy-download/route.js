// app/api/proxy-download/route.js
import { NextResponse } from "next/server";

const ALLOWED_HOST = "res.cloudinary.com";

// POST — URL in body avoids query string encoding issues with signed Cloudinary URLs
export async function POST(req) {
  try {
    const { url } = await req.json();

    if (!url) {
      return NextResponse.json({ error: "Missing url" }, { status: 400 });
    }

    let parsed;
    try {
      parsed = new URL(url);
    } catch {
      return NextResponse.json({ error: "Invalid URL" }, { status: 400 });
    }

    if (parsed.hostname !== ALLOWED_HOST) {
      return NextResponse.json({ error: "Forbidden host" }, { status: 403 });
    }

    const upstream = await fetch(url);

    if (!upstream.ok) {
      console.error("Cloudinary fetch failed:", upstream.status, url);
      return new NextResponse(null, { status: upstream.status });
    }

    const blob        = await upstream.blob();
    const contentType = upstream.headers.get("content-type") ?? "image/jpeg";

    return new NextResponse(blob, {
      status: 200,
      headers: {
        "Content-Type":                contentType,
        "Cache-Control":               "no-store",
        "Access-Control-Allow-Origin": "*",
      },
    });
  } catch (err) {
    console.error("Proxy error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// Keep GET for backward compatibility but redirect to POST logic hint
export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const url = searchParams.get("url");

  if (!url) {
    return NextResponse.json({ error: "Missing url param. Use POST with JSON body instead." }, { status: 400 });
  }

  // Delegate to POST logic by calling the same code
  return POST(new Request(req.url, {
    method:  "POST",
    headers: { "Content-Type": "application/json" },
    body:    JSON.stringify({ url }),
  }));
}