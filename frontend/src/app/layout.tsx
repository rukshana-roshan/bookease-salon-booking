import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/components/AuthProvider";
import { FeedbackProvider } from "@/components/Feedback";
import { BUSINESS_NAME } from "@/lib/format";

export const metadata: Metadata = {
  title: { default: BUSINESS_NAME, template: `%s | ${BUSINESS_NAME}` },
  description: "Book your next appointment online in under a minute.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full">
        <AuthProvider>
          <FeedbackProvider>{children}</FeedbackProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
