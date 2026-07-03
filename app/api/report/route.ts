import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { analyzeCivicIssue, ReportAnalysis } from "@/lib/ai-router";
import { parseGeminiError } from "@/lib/gemini";

// ---------------------------------------------------------------------------
// 3. POST handler
// ---------------------------------------------------------------------------
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // ---- Parse multipart form data ----
    const formData = await request.formData();
    const imageFile = formData.get("image") as File | null;
    const latitude = formData.get("latitude") as string | null;
    const longitude = formData.get("longitude") as string | null;

    if (!imageFile || !latitude || !longitude) {
      return NextResponse.json(
        { error: "Missing required fields: image, latitude, longitude" },
        { status: 400 }
      );
    }

    const lat = parseFloat(latitude);
    const lng = parseFloat(longitude);

    if (Number.isNaN(lat) || Number.isNaN(lng)) {
      return NextResponse.json(
        { error: "latitude and longitude must be valid numbers" },
        { status: 400 }
      );
    }

    // ---- Read the file into a buffer ----
    const arrayBuffer = await imageFile.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const mimeType = imageFile.type || "image/jpeg";

    // ---- Upload to Supabase Storage ----
    const fileName = `${crypto.randomUUID()}.png`;

    const { error: uploadError } = await supabase.storage
      .from("issue_images")
      .upload(fileName, buffer, {
        contentType: mimeType,
        upsert: false,
      });

    if (uploadError) {
      console.error("Supabase upload error:", uploadError);
      return NextResponse.json(
        { error: "Failed to upload image to storage" },
        { status: 500 }
      );
    }

    const {
      data: { publicUrl },
    } = supabase.storage.from("issue_images").getPublicUrl(fileName);

    // ---- Call Multi-AI Router ----
    let parsed: ReportAnalysis;

    try {
      parsed = await analyzeCivicIssue(buffer, mimeType);
    } catch (aiError) {
      console.error("AI Router Analysis failed:", aiError);
      const parsedError = parseGeminiError(aiError);
      
      const errorMessage = parsedError.status === 429 
        ? parsedError.message 
        : "AI Parsing Failed: " + parsedError.message;
        
      return NextResponse.json(
        { error: errorMessage },
        { status: parsedError.status }
      );
    }

    if (!parsed.isAuthentic) {
      // Rejection logic & storage cleanup
      const storageFileName = publicUrl.split('/').pop();
      if (storageFileName) {
        await supabase.storage.from("issue_images").remove([storageFileName]);
      }
      return NextResponse.json(
        { error: parsed.fraudReason || "AI Triage Rejected: Invalid civic issue." },
        { status: 400 }
      );
    }

    // Map severity to integer
    const severityMap: Record<string, number> = {
      Low: 1,
      Medium: 3,
      Critical: 5,
    };
    const mappedSeverity = severityMap[parsed.severity] || 3;

    // ---- Insert into the reports table ----
    const { data: report, error: insertError } = await supabase
      .from("reports")
      .insert({
        title: parsed.title,
        description: parsed.description,
        category: parsed.category,
        severity_score: mappedSeverity,
        latitude: lat,
        longitude: lng,
        image_url: publicUrl,
        status: "Reported",
        user_id: user.id,
      })
      .select()
      .single();

    if (insertError) {
      console.error("Supabase insert error:", insertError);
      return NextResponse.json(
        { error: "Failed to save report to database" },
        { status: 500 }
      );
    }

    // Give civic points securely
    const { error: rpcError } = await supabase.rpc("increment_civic_points", {
      points_to_add: 10,
    });
    if (rpcError) {
      console.error("Failed to increment points:", rpcError);
    }

    return NextResponse.json({ report }, { status: 201 });
  } catch (err) {
    console.error("Unhandled error in POST /api/report:", err);
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
