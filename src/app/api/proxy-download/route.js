// app/api/proxy-download/route.js
// Fetches a signed Cloudinary URL server-side and pipes it back to the client.
// Used by download/page.js to fetch images as blob URLs before canvas compositing
// — this bypasses browser CORS restrictions on cross-origin canvas drawing.
// Security: only allows proxying res.cloudinary.com URLs.

import { NextResponse } from "next/server";

const ALLOWED_HOST = "res.cloudinary.com";

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const url        = searchParams.get("url");
  const asDownload = searchParams.get("download") === "1";

  if (!url) {
    return NextResponse.json({ error: "Missing url param" }, { status: 400 });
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
    return new NextResponse(null, { status: upstream.status });
  }

  const blob        = await upstream.blob();
  const contentType = upstream.headers.get("content-type") ?? "image/jpeg";

  const headers = {
    "Content-Type":  contentType,
    "Cache-Control": "no-store",
    // Allow canvas to use this response cross-origin
    "Access-Control-Allow-Origin": "*",
  };

  // Only add Content-Disposition when explicitly requested as a file download
  if (asDownload) {
    headers["Content-Disposition"] = 'attachment; filename="omoidecam_photo.jpg"';
  }

  return new NextResponse(blob, { status: 200, headers });
}