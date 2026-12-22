import type { Metadata } from "next";
export const metadata:Metadata={title:"ESTATEROIET",description:"ซื้อ ขาย เช่า อสังหาริมทรัพย์ในร้อยเอ็ด"};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="th"><body style={{margin:0,fontFamily:"system-ui,sans-serif"}}>{children}</body></html>}
