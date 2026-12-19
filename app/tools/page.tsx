import { redirect } from 'next/navigation';
import CatalogListing from './CatalogListing';

export const revalidate = 3600;

export const metadata = {
  title: 'AI Tools Directory - All Tools',
  description: 'Browse our complete directory of AI tools. Each tool includes what it does, who it\'s for, and real pricing.',
  alternates: { canonical: '/tools' },
};

export default async function ToolsPage(props: {
  searchParams: Promise<{ q?: string; category?: string; price?: string; free?: string; page?: string; sort?: string; exact?: string; platform?: string }>;
}) {
  const searchParams = await props.searchParams;
  if (Object.keys(searchParams).length === 1 && typeof searchParams.page === 'string'
    && /^[1-9]\d{0,2}$/.test(searchParams.page) && Number(searchParams.page) <= 200) {
    redirect(searchParams.page === '1' ? '/tools' : '/tools/page/' + searchParams.page);
  }
  return <CatalogListing searchParams={props.searchParams} />;
}
