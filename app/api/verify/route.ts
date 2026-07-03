import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { parseGeminiError } from "@/lib/gemini";
import { verifyRepairCompletion, VerificationResult } from "@/lib/ai-router";

// ---------------------------------------------------------------------------
// 3. Haversine formula — distance in meters between two GPS points
// ---------------------------------------------------------------------------
function haversineDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000; // Earth radius in meters
  const toRad = (deg: number) => (deg * Math.PI) / 180;

  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// ---------------------------------------------------------------------------
// 4. POST handler — Dual-Factor AI Verification
// ---------------------------------------------------------------------------
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // ---- Gamified Rate Limiting ----
    // 1. Fetch user's profile to check civic_points and last_submission_at
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("civic_points, last_submission_at")
      .eq("id", user.id)
      .single();

    if (!profileError && profile) {
      const lastSubmission = profile.last_submission_at 
        ? new Date(profile.last_submission_at).getTime() 
        : 0;
      const now = Date.now();
      const timeSinceLast = now - lastSubmission;

      // Dynamic Gamified Threshold
      // High-trust users (> 50 pts) get a 10s cooldown. Normal users get 60s.
      const cooldownMs = profile.civic_points >= 50 ? 10000 : 60000;

      if (timeSinceLast < cooldownMs) {
        const remainingSec = Math.ceil((cooldownMs - timeSinceLast) / 1000);
        return NextResponse.json(
          { error: `Rate limit exceeded. Please wait ${remainingSec} seconds.` },
          { status: 429 }
        );
      }
    }

    // ---- Parse multipart form data ----
    const formData = await request.formData();
    const imageFile = formData.get("image") as File | null;
    const reportId = formData.get("report_id") as string | null;
    const userLatStr = formData.get("user_lat") as string | null;
    const userLngStr = formData.get("user_lng") as string | null;

    if (!imageFile || !reportId) {
      return NextResponse.json(
        { error: "Missing required fields: image, report_id" },
        { status: 400 }
      );
    }

    if (!userLatStr || !userLngStr) {
      return NextResponse.json(
        {
          error:
            "GPS coordinates required. Please enable location services to verify a fix.",
        },
        { status: 400 }
      );
    }

    const userLat = parseFloat(userLatStr);
    const userLng = parseFloat(userLngStr);

    if (isNaN(userLat) || isNaN(userLng)) {
      return NextResponse.json(
        { error: "Invalid GPS coordinates" },
        { status: 400 }
      );
    }

    // ---- Fetch the original report ----
    const { data: report, error: fetchError } = await supabase
      .from("reports")
      .select("*")
      .eq("id", reportId)
      .single();

    if (fetchError || !report) {
      console.error("Failed to fetch report:", fetchError);
      return NextResponse.json(
        { error: "Report not found" },
        { status: 404 }
      );
    }

    // ---- GPS proximity check (Haversine) ----
    const distanceMeters = haversineDistance(
      report.latitude,
      report.longitude,
      userLat,
      userLng
    );

    if (distanceMeters > 50) {
      return NextResponse.json(
        {
          error:
            "Verification failed: You must be physically present at the location to verify this repair.",
          distance: Math.round(distanceMeters),
        },
        { status: 403 }
      );
    }

    // ---- Read the uploaded verification image ----
    const arrayBuffer = await imageFile.arrayBuffer();
    const verifyBuffer = Buffer.from(arrayBuffer);
    const verifyMimeType = imageFile.type || "image/jpeg";

    // ---- Fetch the original report image for comparison ----
    let originalImageBase64: string | null = null;
    let originalMimeType = "image/jpeg";

    if (report.image_url) {
      try {
        const imgResponse = await fetch(report.image_url);
        if (imgResponse.ok) {
          const imgArrayBuffer = await imgResponse.arrayBuffer();
          originalImageBase64 = Buffer.from(imgArrayBuffer).toString("base64");
          originalMimeType =
            imgResponse.headers.get("content-type") || "image/jpeg";
        }
      } catch (imgErr) {
        console.warn("Could not fetch original image for comparison:", imgErr);
      }
    }

    // ---- Upload verification image to Supabase Storage ----
    const fileName = `verify-${crypto.randomUUID()}.png`;

    const { error: uploadError } = await supabase.storage
      .from("issue_images")
      .upload(fileName, verifyBuffer, {
        contentType: verifyMimeType,
        upsert: false,
      });

    if (uploadError) {
      console.error("Supabase upload error:", uploadError);
      return NextResponse.json(
        { error: "Failed to upload verification image" },
        { status: 500 }
      );
    }

    // ---- Call Multi-AI Router ----
    let parsed: VerificationResult;

    try {
      parsed = await verifyRepairCompletion(
        originalImageBase64,
        originalMimeType,
        verifyBuffer,
        verifyMimeType,
        report.category,
        report.title,
        report.description
      );
    } catch (aiError) {
      console.error("AI Router Verification failed:", aiError);
      const parsedError = parseGeminiError(aiError);
      return NextResponse.json(
        { error: parsedError.message },
        { status: parsedError.status }
      );
    }

    // ---- Strict Approval Logic: BOTH conditions must pass ----
    // If AI detects a spoofed location, reject immediately
    if (!parsed.is_same_location) {
      return NextResponse.json(
        {
          verification: parsed,
          report: null,
          error:
            "Spoof detected: The verification photo does not appear to be from the same location as the original report.",
        },
        { status: 400 }
      );
    }

    let updatedReport = null;

    if (parsed.is_same_location && parsed.is_resolved) {
      const { data, error: updateError } = await supabase
        .from("reports")
        .update({ status: "Resolved" })
        .eq("id", reportId)
        .select()
        .single();

      if (updateError) {
        console.error("Supabase update error:", updateError);
        return NextResponse.json(
          { error: "Failed to update report status" },
          { status: 500 }
        );
      }

      updatedReport = data;

      // Award civic points securely
      const { error: rpcError } = await supabase.rpc(
        "increment_civic_points",
        {
          points_to_add: 50,
        }
      );
      if (rpcError) {
        console.error("Failed to increment points:", rpcError);
      }

      // Update last_submission_at timestamp securely
      const { error: timeError } = await supabase.rpc("update_last_submission", {
        user_id_param: user.id,
      });
      if (timeError) {
        console.error("Failed to update submission time:", timeError);
      }
    }

    return NextResponse.json({
      verification: parsed,
      report: updatedReport,
    });
  } catch (err) {
    console.error("Unhandled error in POST /api/verify:", err);
    const message =
      err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
