import { NextResponse } from "next/server";
import cloudinary from "@/lib/cloudinary";

export async function POST(req) {
  try {
    const { photos } = await req.json();

    const uploads = await Promise.all(
      photos.map((dataUrl) =>
        cloudinary.uploader.upload(dataUrl, {
          folder: "omoidecam",     
          resource_type: "image",
        })
      )
    );

    const results = uploads.map((res) => ({
      publicId:   res.public_id,
      secureUrl:  res.secure_url,
    }));

    return NextResponse.json({ success: true, results });
  } catch (err) {
    console.error("Cloudinary upload error:", err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}