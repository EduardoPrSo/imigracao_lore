import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const url = new URL(request.url).searchParams.get("url");

  if (!url || !/^https?:\/\//.test(url)) {
    return new NextResponse("Invalid image URL", { status: 400 });
  }

  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0"
      }
    });

    if (!response.ok) {
      return new NextResponse("Image not found", { status: response.status });
    }

    const contentType = response.headers.get("content-type") ?? "image/jpeg";
    const bytes = await response.arrayBuffer();

    return new NextResponse(bytes, {
      headers: {
        "Cache-Control": "public, max-age=86400",
        "Content-Type": contentType
      }
    });
  } catch {
    return new NextResponse("Image proxy failed", { status: 502 });
  }
}
