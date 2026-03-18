import { NextResponse } from "next/server";
import cloudinary from "@/lib/cloudinary";

export async function POST(req) {
  try {
    // ── Verify credentials are loaded ────────────────────────────────────────
    const cloudName  = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
    const apiKey     = process.env.CLOUDINARY_API_KEY;
    const apiSecret  = process.env.CLOUDINARY_API_SECRET;

    if (!cloudName || !apiKey || !apiSecret) {
      console.error("❌ Missing Cloudinary env vars:", {
        cloudName:  !!cloudName,
        apiKey:     !!apiKey,
        apiSecret:  !!apiSecret,
      });
      return NextResponse.json(
        { error: "Server misconfiguration: missing Cloudinary credentials" },
        { status: 500 }
      );
    }

    const { photos } = await req.json();

    if (!photos?.length) {
      return NextResponse.json({ error: "No photos provided" }, { status: 400 });
    }

    console.log(`📤 Uploading ${photos.length} photo(s) to Cloudinary...`);

    const uploads = await Promise.all(
      photos.map((dataUrl, i) => {
        // Validate it's actually a data URL before sending
        if (!dataUrl?.startsWith("data:")) {
          throw new Error(`Photo ${i + 1} is not a valid data URL`);
        }
        return cloudinary.uploader.upload(dataUrl, {
          folder:        "omoidecam",
          resource_type: "image",
        });
      })
    );

    const results = uploads.map((res) => ({
      publicId:  res.public_id,
      secureUrl: res.secure_url,
    }));

    console.log(`✅ Uploaded ${results.length} photo(s) successfully`);
    return NextResponse.json({ success: true, results });

  } catch (err) {
    // Log the full error so it appears in your terminal / Vercel logs
    console.error("❌ Upload route error:", err?.message ?? err);
    console.error("❌ Full error:", JSON.stringify(err, null, 2));

    return NextResponse.json(
      { success: false, error: err?.message ?? "Unknown upload error" },
      { status: 500 }
    );
  }
}