// app/api/generate-download-token/route.js
// Stores signed Cloudinary URLs in a server-side Map keyed by a short UUID.
// The QR code only contains the short token — keeps the URL tiny and scannable.
// Token TTL: 10 minutes. Automatically cleaned up on expiry.

import { NextResponse } from "next/server";
import cloudinary from "@/lib/cloudinary";

// In-memory store — fine for single-server / dev.
// For production with multiple instances, swap this for Vercel KV or Redis.
const tokenStore = new Map();

// Clean up expired tokens every 5 minutes
setInterval(() => {
  const now = Math.floor(Date.now() / 1000);
  for (const [id, entry] of tokenStore.entries()) {
    if (entry.expiresAt < now) tokenStore.delete(id);
  }
}, 5 * 60 * 1000);

function generateId() {
  // Short random alphanumeric ID — 12 chars, URL-safe
  return Math.random().toString(36).slice(2, 8) +
         Math.random().toString(36).slice(2, 8);
}

export async function POST(req) {
  try {
    const { publicIds, filter } = await req.json();

    if (!publicIds?.length) {
      return NextResponse.json({ error: "No publicIds provided" }, { status: 400 });
    }

    const expiresAt = Math.floor(Date.now() / 1000) + 600; // 10 min TTL

    const signedUrls = publicIds.map((publicId) => {
      const parts = ["f_auto", "q_auto"];
      if (filter && filter !== "none") parts.push(filter);

      return cloudinary.url(publicId, {
        secure:         true,
        sign_url:       true,
        expires_at:     expiresAt,
        transformation: parts.join(","),
        resource_type:  "image",
      });
    });

    // Store under a short token — QR just encodes this ID
    const tokenId = generateId();
    tokenStore.set(tokenId, { signedUrls, expiresAt });

    return NextResponse.json({ tokenId, expiresAt });
  } catch (err) {
    console.error("Token generation error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// GET — called by the download page to resolve a token to URLs
export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const tokenId = searchParams.get("token");

  if (!tokenId) {
    return NextResponse.json({ error: "Missing token" }, { status: 400 });
  }

  const entry = tokenStore.get(tokenId);
  if (!entry) {
    return NextResponse.json({ error: "Token not found or expired" }, { status: 404 });
  }

  const now = Math.floor(Date.now() / 1000);
  if (entry.expiresAt < now) {
    tokenStore.delete(tokenId);
    return NextResponse.json({ error: "Token expired" }, { status: 410 });
  }

  return NextResponse.json({ signedUrls: entry.signedUrls, expiresAt: entry.expiresAt });
}