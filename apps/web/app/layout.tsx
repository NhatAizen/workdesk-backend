import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'WORKDESK',
  description: 'Quản lý hỗ trợ, công việc và nghiệm thu',
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
