import type { Metadata } from "next";
import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { AuthProvider } from "@/context/AuthContext";
import Preloader from "@/components/Preloader";

export const metadata: Metadata = {
  title: "KitKart – Premium Sports Jerseys | Wear The Game",
  description: "Premium quality sports jerseys crafted for fans who expect more than just merchandise. Shop football, cricket & international jerseys.",
  openGraph: {
    title: "KitKart | Football & Cricket Store",
    description:
      "Shop football and cricket jerseys, football boots and sportswear at KitKart.",
    url: "https://kitkart.net",
    siteName: "KitKart",
    images: [
      {
        url: "/assets/og-image.jpg",
        width: 1200,
        height: 630,
        alt: "KitKart Sportswear",
      },
    ],
    locale: "en_IN",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "KitKart | Football & Cricket Store",
    description:
      "Shop football and cricket jerseys, football boots and sportswear at KitKart.",
    images: ["/og-image.jpg"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                if (!sessionStorage.getItem('kitkart_splash_shown')) {
                  document.documentElement.style.setProperty('--content-opacity', '0');
                  document.documentElement.classList.add('splash-active');
                }
              } catch (e) {}
            `,
          }}
        />
      </head>
      <body suppressHydrationWarning>
        <Preloader />
        <div id="main-content" style={{ opacity: "var(--content-opacity, 1)", transition: "opacity 0.6s ease-in" }}>
          <AuthProvider>
            <Navbar />
            <main>{children}</main>
            <Footer />
          </AuthProvider>
        </div>
      </body>
    </html>
  );
}
