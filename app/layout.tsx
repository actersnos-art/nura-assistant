import type {Metadata,Viewport} from "next";
import "./globals.css";
export const metadata:Metadata={title:"Nura — ваш личный ИИ",description:"Умный ассистент с локальной памятью, точными инструментами и тремя языками.",manifest:"/manifest.webmanifest",icons:{icon:"/icon.svg",apple:"/icon-192.png"},appleWebApp:{capable:true,title:"Nura",statusBarStyle:"default"}};
export const viewport:Viewport={width:"device-width",initialScale:1,themeColor:"#fafafa"};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="ru" suppressHydrationWarning><body>{children}</body></html>;}
