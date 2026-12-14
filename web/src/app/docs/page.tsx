'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import figures from './figures.json';
import {
  GraduationCap,
  ChevronRight,
  ChevronDown,
  Cpu,
  Database,
  BarChart3,
  Network,
  ShieldCheck,
  Code2,
  Users,
  ExternalLink,
  Copy,
  Check,
  ArrowLeft,
} from 'lucide-react';

interface PromptItem {
  id: string;
  category: string;
  description: string;
  prompt: string;
}

const PROMPT_LIBRARY: PromptItem[] = [
  {
    id: 'P01',
    category: 'SOP Generation',
    description: 'Generates a tailored Statement of Purpose from student profile, target university, and scholarship criteria.',
    prompt:
      'You are an expert admissions advisor. Draft a compelling, authentic Statement of Purpose (700-900 words) for a Bangladeshi applicant applying to [Target Program] at [University] under [Scholarship Name]. Highlight academic background (CGPA: [CGPA], Major: [Major]), research/project experience, career goals, and why this program is the ideal fit.',
  },
  {
    id: 'P02',
    category: 'SOP Review',
    description: 'Evaluates an existing SOP for structure, clarity, impact, and alignment with scholarship rubrics.',
    prompt:
      'Review the following Statement of Purpose against international scholarship selection criteria. Provide: (1) Overall score out of 10, (2) Strengths, (3) Weaknesses or generic clichés to remove, and (4) Concrete line-by-line improvement suggestions.',
  },
  {
    id: 'P03',
    category: 'SOP Paraphrasing',
    description: 'Refines tone, academic vocabulary, and flow while preserving the applicant’s original voice.',
    prompt:
      'Paraphrase the following SOP paragraph to sound more academic, concise, and persuasive without losing the original meaning or inventing new facts. Keep the tone natural and human.',
  },
  {
    id: 'P04',
    category: 'CV Analysis',
    description: 'Extracts strengths, skill gaps, and scholarship readiness from a student’s academic CV.',
    prompt:
      'Analyze the following academic CV for international scholarship readiness. Identify: (1) Key academic & research highlights, (2) Missing sections or weak bullet points, (3) Recommended target countries/scholarships, and (4) Actionable next steps to improve competitiveness.',
  },
  {
    id: 'P05',
    category: 'Scholarship Chatbot',
    description: 'Answers student queries on eligibility, deadlines, IELTS/CGPA requirements, and application steps.',
    prompt:
      'You are ScholarConnect AI, a helpful scholarship advisor for Bangladeshi students. Answer the user’s question accurately based on their profile (CGPA, IELTS, Major, Target Country). If a detail is uncertain, clearly state what to verify on the official scholarship portal.',
  },
  {
    id: 'P06',
    category: 'Scholarship Data Extraction',
    description: 'Structures unstructured scholarship announcements into clean JSON fields.',
    prompt:
      'Extract structured scholarship metadata from the text below into JSON with keys: title, provider, country, level, field, funding_type (Full Funded | Partial Funded | Self Funded | Other), min_cgpa, min_ielts, deadline (YYYY-MM-DD or null), and official_link.',
  },
  {
    id: 'P07',
    category: 'AI-assisted Development',
    description: 'Accelerates feature implementation across Next.js web, Expo mobile, and Django REST API.',
    prompt:
      'Implement [Feature] in [Target File] following the existing project conventions (Next.js App Router + Tailwind / Expo Router / Django REST Framework). Keep functions modular, avoid duplicating logic, and preserve existing comments.',
  },
  {
    id: 'P08',
    category: 'Debugging',
    description: 'Diagnoses root causes across API pagination, filter logic, auth tokens, and mobile/web UI.',
    prompt:
      'Diagnose why [Symptom] occurs in [Component/Endpoint]. Trace the request/state flow from frontend to backend, identify the exact root cause, and provide a minimal, verified fix.',
  },
  {
    id: 'P09',
    category: 'Software Testing',
    description: 'Generates unit and integration test cases for API endpoints, filters, and eligibility logic.',
    prompt:
      'Write focused test cases for [Module/Function] covering happy paths, edge cases (null/empty fields, boundary CGPA/IELTS values, expired deadlines), and error handling.',
  },
  {
    id: 'P10',
    category: 'Technical Documentation',
    description: 'Produces clear architecture, API, and deployment documentation for judges and developers.',
    prompt:
      'Write concise, accurate technical documentation for [System/Module] covering architecture, data flow, API contracts, security controls, and setup instructions.',
  },
];

export default function DocsPage() {
  const [openSection, setOpenSection] = useState<string>('prompt-library');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const toggleSection = (id: string) => {
    setOpenSection((prev) => (prev === id ? '' : id));
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const sections = [
    {
      id: 'system-architecture',
      title: 'System Architecture',
      icon: Network,
      content: (
        <div className="space-y-3 text-sm text-slate-600 leading-relaxed">
          <p>
            ScholarshipConnect-BD uses a decoupled three-tier architecture:
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-slate-600">
            <li>
              <span className="font-semibold text-[#222222]">Web Client:</span> Next.js (App Router, TypeScript, Tailwind CSS) deployed on Vercel.
            </li>
            <li>
              <span className="font-semibold text-[#222222]">Mobile Client:</span> React Native / Expo Router (Android & iOS) with offline caching.
            </li>
            <li>
              <span className="font-semibold text-[#222222]">Backend API:</span> Django + Django REST Framework with Firebase Authentication and AI/NLP services.
            </li>
          </ul>
        </div>
      ),
    },
    {
      id: 'system-figures',
      title: 'System Diagrams & Screenshots',
      icon: Network,
      content: (
        <div className="space-y-6 text-sm text-slate-600">
          <p>The diagrams show the web application and selected data relationships. Screenshots illustrate the submission version. Listings, scores, prices and available services may change. Select a figure to open it at full size.</p>
          {Object.entries(figures).map(([group, items]) => (
            <section key={group}>
              <h3 className="mb-3 font-semibold text-slate-900">{group}</h3>
              <div className="grid gap-4 sm:grid-cols-2">
                {items.map(({ file, title, description, width, height }) => (
                  <a
                    key={file}
                    href={`/docs/figures/${file}.webp`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-xl border border-slate-200 p-3 hover:border-teal-600 focus-visible:outline-teal-700"
                  >
                    <Image
                      src={`/docs/figures/${file}.webp`}
                      alt={description}
                      width={width}
                      height={height}
                      unoptimized
                      className="h-44 w-full object-contain"
                    />
                    <span className="mt-3 flex items-center gap-2 font-semibold text-teal-800">
                      {title}<ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </a>
                ))}
              </div>
            </section>
          ))}
        </div>
      ),
    },
    {
      id: 'ai-nlp-pipeline',
      title: 'AI & NLP Pipeline',
      icon: Cpu,
      content: (
        <div className="space-y-3 text-sm text-slate-600 leading-relaxed">
          <p>
            Our AI pipeline powers personalized scholarship matching, SOP generation/review, CV analysis, and conversational guidance:
          </p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>Eligibility scoring compares student CGPA, IELTS, degree level, and major against scholarship thresholds.</li>
            <li>LLM-backed SOP & CV tools provide structured feedback and tailored drafts.</li>
            <li>Multi-source feed normalization classifies funding type (`Full Funded`, `Partial Funded`, `Self Funded`).</li>
          </ul>
        </div>
      ),
    },
    {
      id: 'data-lifecycle',
      title: 'Data Lifecycle',
      icon: Database,
      content: (
        <div className="space-y-3 text-sm text-slate-600 leading-relaxed">
          <p>
            Scholarship data is aggregated from curated admin entries and live public feeds (Opportunities Corners, Scholars4Dev, ScholarshipRoar, Grudged), deduplicated by title, and cached for fast mobile/web rendering.
          </p>
        </div>
      ),
    },
    {
      id: 'evaluation-benchmarks',
      title: 'Evaluation & Benchmarks',
      icon: BarChart3,
      content: (
        <div className="space-y-3 text-sm text-slate-600 leading-relaxed">
          <p>
            Key quality metrics tracked across the platform:
          </p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>Filter precision across Country, Degree Level, Field of Study, and Funding Type.</li>
            <li>Matchmaker relevance based on CGPA, IELTS, and target country alignment.</li>
            <li>Response latency with client-side caching and parallel API aggregation.</li>
          </ul>
        </div>
      ),
    },
    {
      id: 'security-privacy',
      title: 'Security & Privacy',
      icon: ShieldCheck,
      content: (
        <div className="space-y-3 text-sm text-slate-600 leading-relaxed">
          <p>
            Authentication is handled via Firebase ID token verification on the Django backend. Admin portals enforce role-based access (`ADMIN_EMAILS` / `is_staff`) and secondary security verification.
          </p>
        </div>
      ),
    },
    {
      id: 'prompt-library',
      title: 'Prompt Library & Build Provenance',
      icon: Code2,
      content: (
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Production prompts organized by category (<span className="text-[#2A9D8F] font-semibold">P01 – P10</span>) used across ScholarConnect AI:
          </p>
          <div className="grid grid-cols-1 gap-3">
            {PROMPT_LIBRARY.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 bg-white p-4 space-y-2 shadow-sm"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="px-2 py-0.5 text-xs font-bold rounded bg-[#E6F7F5] text-[#2A9D8F] border border-[#2A9D8F]/25">
                      {item.id}
                    </span>
                    <h4 className="text-sm font-semibold text-[#222222]">{item.category}</h4>
                  </div>
                  <button
                    onClick={() => handleCopy(item.id, item.prompt)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
                  >
                    {copiedId === item.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#2A9D8F]" />
                        <span className="text-[#2A9D8F]">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
                <p className="text-xs text-slate-500">{item.description}</p>
                <pre className="text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-lg p-3 whitespace-pre-wrap font-mono leading-relaxed">
                  {item.prompt}
                </pre>
              </div>
            ))}
          </div>
        </div>
      ),
    },
    {
      id: 'team-social-impact',
      title: 'Team & Social Impact',
      icon: Users,
      content: (
        <div className="space-y-3 text-sm text-slate-600 leading-relaxed">
          <p>
            Built to democratize global higher-education access for Bangladeshi students by combining verified scholarship discovery, AI application support, and peer mentorship in one platform.
          </p>
        </div>
      ),
    },
    {
      id: 'source-code-demo',
      title: 'Source Code & Live Demo',
      icon: ExternalLink,
      content: (
        <div className="space-y-3 text-sm text-slate-600 leading-relaxed">
          <p>
            Repository:{' '}
            <a
              href="https://github.com/yanayem/ScholarshipConnect-BD"
              target="_blank"
              rel="noreferrer"
              className="text-[#2A9D8F] font-medium hover:underline"
            >
              github.com/yanayem/ScholarshipConnect-BD
            </a>
          </p>
        </div>
      ),
    },
  ];

  return (
    <div className="min-h-screen bg-[#F8F2E7] text-[#222222]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
        {/* Top Bar */}
        <div className="flex items-center justify-between pb-6 border-b border-slate-200">
          <div className="flex items-center gap-3">
            <Link
              href="/home"
              className="p-2 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-[#2A9D8F] hover:border-[#2A9D8F]/40 transition shadow-sm"
              aria-label="Back to Home"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div className="flex items-center gap-2.5">
              <GraduationCap className="w-6 h-6 text-[#2A9D8F]" />
              <span className="text-lg font-bold tracking-tight text-[#222222]">
                ScholarConnect AI
              </span>
            </div>
          </div>
          <span className="text-xs font-medium text-[#2A9D8F] bg-[#E6F7F5] px-3 py-1 rounded-full border border-[#2A9D8F]/25">
            Technical Docs
          </span>
        </div>

        {/* Hero */}
        <div className="py-8">
          <h1 className="text-2xl sm:text-3xl font-bold text-[#222222] tracking-tight">
            AI-Powered Scholarship Decision Support
          </h1>
          <p className="text-sm sm:text-base text-slate-600 mt-2">
            Technical Architecture &amp; Project Documentation
          </p>

          {/* 3 Highlight Pills */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-6">
            <button
              onClick={() => setOpenSection('ai-nlp-pipeline')}
              className="py-3 px-4 rounded-xl bg-white border border-slate-200 hover:border-[#2A9D8F]/50 hover:bg-[#E6F7F5]/50 text-[#2A9D8F] text-sm font-semibold transition text-center shadow-sm"
            >
              AI Models
            </button>
            <button
              onClick={() => setOpenSection('data-lifecycle')}
              className="py-3 px-4 rounded-xl bg-white border border-slate-200 hover:border-[#2A9D8F]/50 hover:bg-[#E6F7F5]/50 text-[#2A9D8F] text-sm font-semibold transition text-center shadow-sm"
            >
              Data Pipeline
            </button>
            <button
              onClick={() => setOpenSection('evaluation-benchmarks')}
              className="py-3 px-4 rounded-xl bg-white border border-slate-200 hover:border-[#2A9D8F]/50 hover:bg-[#E6F7F5]/50 text-[#2A9D8F] text-sm font-semibold transition text-center shadow-sm"
            >
              Evaluation
            </button>
          </div>
        </div>

        {/* Accordion Sections */}
        <div className="divide-y divide-slate-200 border-t border-b border-slate-200 bg-white rounded-xl px-4 sm:px-6 shadow-sm">
          {sections.map((section) => {
            const Icon = section.icon;
            const isOpen = openSection === section.id;
            return (
              <div key={section.id} className="py-1">
                <button
                  onClick={() => toggleSection(section.id)}
                  className="w-full flex items-center justify-between py-4 px-2 text-left hover:bg-[#F8F2E7]/60 rounded-lg transition"
                >
                  <div className="flex items-center gap-3">
                    <Icon className="w-4 h-4 text-[#2A9D8F] shrink-0" />
                    <span className="text-sm sm:text-base font-semibold text-[#222222]">
                      {section.title}
                    </span>
                  </div>
                  {isOpen ? (
                    <ChevronDown className="w-4 h-4 text-[#2A9D8F] shrink-0" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  )}
                </button>
                {isOpen && <div className="px-2 pb-5 pt-1">{section.content}</div>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
