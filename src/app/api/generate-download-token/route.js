// app/api/generate-download-token/route.js
import { NextResponse } from "next/server";
import { Redis } from "@upstash/redis";
import cloudinary from "@/lib/cloudinary";

// Upstash Redis client — initialized inside each handler so env vars are
// guaranteed to be loaded (module-level init can fail during Next.js cold start)
function getRedis() {
  return new Redis({
    url:   process.env.UPSTASH_REDIS_REST_URL,
    token: process.env.UPSTASH_REDIS_REST_TOKEN,
  });
}

function generateId() {
  return Math.random().toString(36).slice(2, 8) +
         Math.random().toString(36).slice(2, 8);
}

// POST — create token, store signed URLs in Redis, return short ID for QR
export async function POST(req) {
  try {
    const { publicIds, filter, cols, footerText, selectedSticker } = await req.json();

    if (!publicIds?.length) {
      return NextResponse.json({ error: "No publicIds provided" }, { status: 400 });
    }

    const redis     = getRedis();
    const expiresAt = Math.floor(Date.now() / 1000) + 600;

    // Re-configure Cloudinary inside the handler to ensure env vars are loaded
    cloudinary.config({
      cloud_name: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
      api_key:    process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
    }); // 10 min TTL

    const signedUrls = publicIds.map((publicId) => {
      // Build transformation as array of objects — NOT a comma-separated string.
      // Passing a string causes Cloudinary to prefix with "t_" (named transformation)
      // which produces an invalid URL like /t_f_auto,q_auto/ instead of /f_auto,q_auto/
      const transformation = [{ fetch_format: "auto", quality: "auto" }];
      if (filter && filter !== "none") {
        // e.g. "e_art:aurora" → { effect: "art:aurora" }
        //      "e_grayscale"  → { effect: "grayscale" }
        const effectValue = filter.replace(/^e_/, "");
        transformation.push({ effect: effectValue });
      }

      return cloudinary.url(publicId, {
        secure:         true,
        sign_url:       true,
        expires_at:     expiresAt,
        transformation: transformation,
        resource_type:  "image",
      });
    });

    const tokenId = generateId();

    // Store in Redis — ex: 600 means auto-delete after 600 seconds
    await redis.set(
      `omoidecam:token:${tokenId}`,
      JSON.stringify({ signedUrls, expiresAt, cols: cols ?? 1, footerText: footerText ?? "OmoideCam", selectedSticker: selectedSticker ?? null }),
      { ex: 600 }
    );

    return NextResponse.json({ tokenId, expiresAt });
  } catch (err) {
    console.error("Token generation error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// GET — resolve token → signed URLs (called by download/page.js)
export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const tokenId = searchParams.get("token");

  if (!tokenId) {
    return NextResponse.json({ error: "Missing token" }, { status: 400 });
  }

  try {
    const redis = getRedis();
    const raw   = await redis.get(`omoidecam:token:${tokenId}`);

    if (!raw) {
      return NextResponse.json({ error: "Token not found or expired" }, { status: 404 });
    }

    const entry = typeof raw === "string" ? JSON.parse(raw) : raw;

    const now = Math.floor(Date.now() / 1000);
    if (entry.expiresAt < now) {
      await redis.del(`omoidecam:token:${tokenId}`);
      return NextResponse.json({ error: "Token expired" }, { status: 410 });
    }

    return NextResponse.json({
      signedUrls:      entry.signedUrls,
      expiresAt:       entry.expiresAt,
      cols:            entry.cols ?? 1,
      footerText:      entry.footerText ?? "OmoideCam",
      selectedSticker: entry.selectedSticker ?? null,
    });
  } catch (err) {
    console.error("Token resolve error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}