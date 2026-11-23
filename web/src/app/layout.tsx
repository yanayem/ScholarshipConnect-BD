import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";
import { MentorModeProvider } from "@/context/MentorModeContext";
import { SWRProvider } from "@/context/SWRProvider";
import ProtectedRoute from "@/components/ProtectedRoute";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#2A9D8F",
};

export const metadata: Metadata = {
  title: {
    default: "ScholarshipConnectBD | International Scholarships for Bangladeshi Students",
    template: "%s | ScholarshipConnectBD",
  },
  description:
    "Discover fully funded and partial international scholarships, explore 10,000+ universities, connect with professors and mentors, and track applications in one place.",
  keywords: [
    "ScholarshipConnectBD",
    "scholarships for Bangladeshi students",
    "fully funded scholarships",
    "study abroad Bangladesh",
    "international universities",
    "university professors",
    "scholarship mentorship",
  ],
  icons: {
    icon: "/icon.png",
    shortcut: "/icon.png",
    apple: "/icon.png",
  },
  openGraph: {
    title: "ScholarshipConnectBD | Bridging Bangladeshi Students to Global Opportunities",
    description:
      "Discover fully funded and partial international scholarships, explore universities, and connect with mentors.",
    type: "website",
    siteName: "ScholarshipConnectBD",
    images: [
      {
        url: "/icon.png",
        width: 512,
        height: 512,
        alt: "ScholarshipConnectBD Logo",
      },
    ],
  },
  twitter: {
    card: "summary",
    title: "ScholarshipConnectBD",
    description:
      "Discover international scholarships, universities, and professors for Bangladeshi students.",
    images: ["/icon.png"],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased pb-20 lg:pb-0 overflow-x-hidden max-w-full`} suppressHydrationWarning>
        <SWRProvider>
          <AuthProvider>
            <MentorModeProvider>
              <ProtectedRoute>
                {children}
              </ProtectedRoute>
            </MentorModeProvider>
          </AuthProvider>
        </SWRProvider>
      </body>
    </html>
  );
}
