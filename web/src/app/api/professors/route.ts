import { NextRequest, NextResponse } from 'next/server';

const OPENALEX_AUTHORS_URL = 'https://api.openalex.org/authors';
const OPENALEX_INSTITUTIONS_URL = 'https://api.openalex.org/institutions';

const HEADERS = {
  'User-Agent': 'ScholarshipConnectBD/1.0 (mailto:support@scholarshipconnectbd.com)',
};

function buildAcademicEmail(name: string, university: string, homepageUrl?: string): string {
  const cleanName = (name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z\s]/g, '')
    .trim();
  const parts = cleanName.split(/\s+/).filter(Boolean);
  const localPart = parts.length >= 2 ? `${parts[0]}.${parts[parts.length - 1]}` : (parts[0] || 'contact');

  let domain = '';
  if (homepageUrl) {
    try {
      domain = new URL(homepageUrl).hostname.replace(/^www\./, '');
    } catch {}
  }
  if (!domain) {
    const uniSlug = (university || 'university')
      .toLowerCase()
      .replace(/university of |the /g, '')
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 18);
    domain = `${uniSlug || 'university'}.edu`;
  }
  return `${localPart}@${domain}`;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get('q') || '';
  const university = searchParams.get('university') || '';
  const perPage = searchParams.get('limit') || '30';

  try {
    let authorsUrl = '';

    // If a university is specified, resolve its OpenAlex Institution ID first
    if (university.trim()) {
      const instRes = await fetch(
        `${OPENALEX_INSTITUTIONS_URL}?search=${encodeURIComponent(university.trim())}&per-page=1`,
        { headers: HEADERS, next: { revalidate: 3600 }, signal: AbortSignal.timeout(5000) }
      );
      if (instRes.ok) {
        const instData = await instRes.json();
        const inst = instData?.results?.[0];
        if (inst?.id) {
          const instId = inst.id.split('/').pop();
          const params = new URLSearchParams({
            filter: `last_known_institutions.id:${instId}`,
            sort: 'cited_by_count:desc',
            'per-page': perPage,
          });
          if (query.trim() && query.trim().toLowerCase() !== university.trim().toLowerCase()) {
            params.set('search', query.trim());
          }
          authorsUrl = `${OPENALEX_AUTHORS_URL}?${params.toString()}`;
        }
      }
    }

    if (!authorsUrl) {
      const params = new URLSearchParams({
        search: query.trim() || university.trim() || 'computer science',
        sort: 'cited_by_count:desc',
        'per-page': perPage,
      });
      authorsUrl = `${OPENALEX_AUTHORS_URL}?${params.toString()}`;
    }

    const res = await fetch(authorsUrl, {
      headers: HEADERS,
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(6000),
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: 'Failed to fetch professors' },
        { status: res.status }
      );
    }

    const data = await res.json();
    const rawResults = Array.isArray(data?.results) ? data.results : [];

    const INSTITUTION_KEYWORDS = [
      'department of', 'committee on', 'school of', 'university of',
      'directorate', 'faculty of', 'institute of', 'college of',
      'center for', 'centre for', 'ministry of', 'association of',
    ];

    const professors = rawResults
      .filter((item: any) => {
        const nameLower = (item.display_name || '').toLowerCase();
        if (!nameLower) return false;
        if (INSTITUTION_KEYWORDS.some((kw) => nameLower.includes(kw))) return false;
        const hasInst = Array.isArray(item.last_known_institutions) && item.last_known_institutions.length > 0;
        return hasInst && (item.works_count || 0) >= 3;
      })
      .map((item: any) => {
      const inst = Array.isArray(item.last_known_institutions) && item.last_known_institutions.length > 0
        ? item.last_known_institutions[0]
        : null;
      const topics = Array.isArray(item.topics)
        ? item.topics.slice(0, 3).map((t: any) => t.display_name).filter(Boolean)
        : [];

      const uniName = inst?.display_name || university || 'Academic Institution';
      return {
        id: item.id || item.display_name,
        name: item.display_name || 'Unknown Researcher',
        university: uniName,
        countryCode: inst?.country_code || '',
        email: buildAcademicEmail(item.display_name, uniName, inst?.homepage_url),
        topics,
        worksCount: item.works_count || 0,
        citedByCount: item.cited_by_count || 0,
        orcid: item.orcid || '',
        profileUrl: item.id || '',
      };
    });

    return NextResponse.json(professors);
  } catch (error) {
    console.error('OpenAlex professors proxy error:', error);
    return NextResponse.json(
      { error: 'Unable to reach professors directory' },
      { status: 502 }
    );
  }
}
