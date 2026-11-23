import { NextResponse } from 'next/server';

function stripHtml(html: string): string {
  return (html || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&#8211;/g, '-')
    .replace(/&#8217;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function detectFundingType(text: string): 'Full Funded' | 'Partial Funded' | 'Self Funded' | 'Other' {
  const lower = (text || '').toLowerCase();
  if (
    lower.includes('fully funded') ||
    lower.includes('full funded') ||
    lower.includes('full tuition') ||
    lower.includes('100% funded')
  ) {
    return 'Full Funded';
  }
  if (lower.includes('self funded') || lower.includes('self-funded')) {
    return 'Self Funded';
  }
  if (
    lower.includes('partial') ||
    lower.includes('stipend') ||
    lower.includes('tuition waiver') ||
    lower.includes('up to $') ||
    lower.includes('grant')
  ) {
    return 'Partial Funded';
  }
  return 'Other';
}

function detectCountry(title: string): string {
  const countries = [
    'USA', 'UK', 'United Kingdom', 'United States', 'Canada', 'Australia',
    'Germany', 'Japan', 'China', 'South Korea', 'Malaysia', 'Turkey',
    'France', 'Italy', 'Sweden', 'Netherlands', 'Switzerland', 'Europe',
    'Saudi Arabia', 'UAE', 'Singapore', 'New Zealand', 'Ireland', 'Hungary',
  ];
  const lower = title.toLowerCase();
  for (const c of countries) {
    if (lower.includes(c.toLowerCase())) return c;
  }
  return 'International';
}

function detectLevel(text: string): string {
  const lower = (text || '').toLowerCase();
  if (lower.includes('phd') || lower.includes('ph.d') || lower.includes('doctoral')) return 'Ph.D.';
  if (lower.includes('master') || lower.includes('postgraduate')) return 'Postgraduate';
  if (lower.includes('bachelor') || lower.includes('undergraduate')) return 'Undergraduate';
  if (lower.includes('fellowship')) return 'Fellowship';
  return 'All Levels';
}

export async function GET() {
  const results: any[] = [];

  const [oppRes, grudgedRes] = await Promise.allSettled([
    fetch('https://opportunitiescorners.com/wp-json/wp/v2/posts?search=scholarship&per_page=30', {
      headers: { 'User-Agent': 'ScholarshipConnectBD/1.0' },
      next: { revalidate: 1800 },
      signal: AbortSignal.timeout(5000),
    }),
    fetch('https://scholarships.grudged.io/api/scholarships?limit=25', {
      headers: { 'User-Agent': 'ScholarshipConnectBD/1.0' },
      next: { revalidate: 1800 },
      signal: AbortSignal.timeout(5000),
    }),
  ]);

  if (oppRes.status === 'fulfilled' && oppRes.value.ok) {
    try {
      const posts = await oppRes.value.json();
      if (Array.isArray(posts)) {
        for (const p of posts) {
          const title = stripHtml(p?.title?.rendered || '');
          const summary = stripHtml(p?.excerpt?.rendered || '');
          if (!title) continue;
          const fundingType = detectFundingType(`${title} ${summary}`);
          results.push({
            id: `live-opp-${p.id}`,
            title,
            provider: 'International Scholarship Feed',
            country: detectCountry(title),
            amount: fundingType,
            funding_type: fundingType,
            category: detectLevel(`${title} ${summary}`),
            level: detectLevel(`${title} ${summary}`),
            deadline: p.date ? p.date.slice(0, 10) : null,
            description: summary,
            official_link: p.link || '',
            is_external: true,
          });
        }
      }
    } catch {}
  }

  if (grudgedRes.status === 'fulfilled' && grudgedRes.value.ok) {
    try {
      const data = await grudgedRes.value.json();
      const items = Array.isArray(data?.results) ? data.results : [];
      for (const s of items) {
        const title = s?.name || '';
        if (!title) continue;
        const summary = s?.summary || '';
        const amountStr = s?.award?.amount_max
          ? `Up to $${Number(s.award.amount_max).toLocaleString()} ${s.award.currency || 'USD'}`
          : s?.award?.basis || 'Merit / Need Award';
        const fundingType = detectFundingType(`${title} ${summary} ${amountStr}`);
        results.push({
          id: `live-grudged-${s.id}`,
          title,
          provider: s.sponsor || 'Open Scholarships',
          country: 'USA / International',
          amount: amountStr,
          funding_type: fundingType,
          category: 'Undergraduate',
          level: 'Undergraduate / Graduate',
          deadline: typeof s.deadline === 'object' && s.deadline !== null ? (s.deadline.date || s.deadline.type || null) : (s.deadline || null),
          description: summary,
          official_link: s.url || s.application_url || '',
          is_external: true,
        });
      }
    } catch {}
  }

  return NextResponse.json({ scholarships: results });
}
