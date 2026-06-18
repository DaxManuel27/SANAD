import { ReactNode } from "react";
import { Inter } from "next/font/google";
import { Viewport } from "next";
import { getSEOTags } from "@/libs/seo";
import ClientLayout from "@/components/LayoutClient";
import { SupportWidget } from "@/components/sanad/SupportWidget";
import config from "@/config";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import "./globals.css";

const font = Inter({ subsets: ["latin"] });

export const viewport: Viewport = {
	// Will use the primary color of your theme to show a nice theme color in the URL bar of supported browsers
	themeColor: config.colors.main,
	width: "device-width",
	initialScale: 1,
};

// This adds default SEO tags to all pages in our app.
// You can override them in each page passing params to getSOTags() function.
export const metadata = getSEOTags();

export default async function RootLayout({ children }: { children: ReactNode }) {
	const locale = await getLocale();
	const messages = await getMessages();

	return (
		<html
			lang={locale}
			dir={locale === "ar" ? "rtl" : "ltr"}
			data-theme={config.colors.theme}
			className={font.className}
		>
			<body>
				<NextIntlClientProvider messages={messages}>
					{/* ClientLayout contains all the client wrappers (toast messages, top loader, tooltips, etc.) */}
					<ClientLayout>{children}</ClientLayout>
					<SupportWidget />
				</NextIntlClientProvider>
			</body>
		</html>
	);
}
