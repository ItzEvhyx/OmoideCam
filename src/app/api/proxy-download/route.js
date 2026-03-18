// app/api/proxy-download/route.js
// Fetches a signed Cloudinary URL server-side and pipes it back to the client
// with Content-Disposition: attachment so mobile browsers trigger Save instead
// of opening in the browser tab.
//
// Security: only allows requests to res.cloudinary.com — nothing else.

import { NextResponse } from "next/server";

const ALLOWED_HOST = "res.cloudinary.com";

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const url = searchParams.get("url");

  // Validate — only proxy Cloudinary URLs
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

  // Fetch from Cloudinary — the signed URL handles auth on their end
  const upstream = await fetch(url);

  if (!upstream.ok) {
    // 401/403 from Cloudinary means the signed URL expired
    return new NextResponse(null, { status: upstream.status });
  }

  const blob        = await upstream.blob();
  const contentType = upstream.headers.get("content-type") ?? "image/jpeg";

  return new NextResponse(blob, {
    status: 200,
    headers: {
      "Content-Type":        contentType,
      // Forces Save As dialog on mobile instead of opening in browser
      "Content-Disposition": 'attachment; filename="omoidecam_photo.jpg"',
      // Don't cache — these are single-use signed URLs
      "Cache-Control":       "no-store",
    },
  });
}