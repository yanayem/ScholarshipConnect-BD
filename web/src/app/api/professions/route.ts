import { NextRequest, NextResponse } from 'next/server';

const ESCO_API_URL = 'https://ec.europa.eu/esco/api/search';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get('q') || 'engineer';
  const limit = searchParams.get('limit') || '30';

  const params = new URLSearchParams({
    type: 'occupation',
    language: 'en',
    text: query.trim() || 'engineer',
    limit,
  });

  try {
    const res = await fetch(`${ESCO_API_URL}?${params.toString()}`, {
      cache: 'no-store',
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: 'Failed to fetch professions' },
        { status: res.status }
      );
    }

    const data = await res.json();
    const rawResults = data?._embedded?.results || [];

    const professions = rawResults.map((item: any) => ({
      id: item.uri || item.title,
      title: item.title,
      uri: item.uri || '',
      code: item.code || '',
    }));

    return NextResponse.json(professions);
  } catch (error) {
    console.error('ESCO professions proxy error:', error);
    return NextResponse.json(
      { error: 'Unable to reach professions directory' },
      { status: 502 }
    );
  }
}
