import { NextRequest, NextResponse } from 'next/server';

const HIPOLABS_URL = 'http://universities.hipolabs.com/search';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const name = searchParams.get('name') || '';
  const country = searchParams.get('country') || '';

  const params = new URLSearchParams();
  if (name.trim()) params.set('name', name.trim());
  if (country.trim()) params.set('country', country.trim());
  if (!params.toString()) {
    params.set('country', 'bangladesh');
  }

  try {
    const res = await fetch(`${HIPOLABS_URL}?${params.toString()}`, {
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(6000),
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: 'Failed to fetch universities' },
        { status: res.status }
      );
    }

    const data = await res.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error('Hipolabs proxy error:', error);
    return NextResponse.json(
      { error: 'Unable to reach university directory' },
      { status: 502 }
    );
  }
}
