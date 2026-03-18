// app/api/generate-download-token/route.js
import { NextResponse } from "next/server";
import { Redis } from "@upstash/redis";
import cloudinary from "@/lib/cloudinary";

function getRedis() {
  return new Redis({
    url:   process.env.KV_REST_API_URL,
    token: process.env.KV_REST_API_TOKEN,
  });
}

function generateId() {
  return Math.random().toString(36).slice(2, 8) +
         Math.random().toString(36).slice(2, 8);
}

export async function POST(req) {
  try {
    const { publicIds, filter, cols, footerText, selectedSticker, bgSrc } = await req.json();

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
    });

    // ── TEMPORARY DEBUG LOG — remove after confirming env vars ──
    console.log("Cloudinary config check:", {
      cloud:  !!process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
      key:    !!process.env.CLOUDINARY_API_KEY,
      secret: !!process.env.CLOUDINARY_API_SECRET,
    });

    const signedUrls = publicIds.map((publicId) => {
      const transformation = [{ fetch_format: "auto", quality: "auto" }];
      if (filter && filter !== "none") {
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

    await redis.set(
      `omoidecam:token:${tokenId}`,
      JSON.stringify({
        signedUrls,
        expiresAt,
        cols:            cols ?? 1,
        footerText:      footerText ?? "OmoideCam",
        selectedSticker: selectedSticker ?? null,
        bgSrc:           bgSrc ?? null,
      }),
      { ex: 600 }
    );

    return NextResponse.json({ tokenId, expiresAt });
  } catch (err) {
    console.error("Token generation error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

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
      bgSrc:           entry.bgSrc ?? null,
    });
  } catch (err) {
    console.error("Token resolve error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}