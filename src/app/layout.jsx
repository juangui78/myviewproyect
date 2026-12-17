import "./globals.css";
import { Providers } from './providers'

export const metadata = {
  metadataBase: new URL("https://www.my-view.com.co"),
  title: "MyView_",
  description:
    "Plataforma web de fotogrametría aérea y visualización 3D para inmobiliarias, constructoras, ingeniería y topografía.",
  openGraph: {
    title: "MyView_",
    description:
      "Explora terrenos y proyectos en 3D desde el navegador: inventario interactivo de lotes, panorámicas 360° y seguimiento temporal de obra.",
    url: "https://www.my-view.com.co",
    siteName: "MyView_",
    locale: "es_CO",
    type: "website",
  },
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black",
    title: "MyView",
  },
  icons: {
    icon: "/logos/isotipo-full-color.png",
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#030D1C",
};

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <head>
        <link rel="shortcut icon" href="/logos/isotipo-full-color.png" type="image/x-icon" />
      </head>
      <body>
        <Providers>
          {children}
        </Providers>  
      </body>
    </html>
  );
}
