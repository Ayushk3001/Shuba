import type { Metadata } from "next";
import { Toaster } from "sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: "Shubharambham Business Manager",
  description:
    "Internal business management application for Shubharambham — gifting, hampers and return gifts.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-[#FAFAF9] text-[#252525] font-sans">
        {children}
        <Toaster position="top-right" richColors />
      </body>
    </html>
  );
}
