import { notFound, redirect } from 'next/navigation';
import CatalogListing from '../../CatalogListing';

export const revalidate = 3600;
type Props = { params: Promise<{ number: string }> };

async function pageNumber(props: Props) {
  const { number } = await props.params;
  if (!/^[1-9]\d{0,2}$/.test(number) || Number(number) > 200) notFound();
  if (number === '1') redirect('/tools');
  return number;
}

export async function generateMetadata(props: Props) {
  const page = await pageNumber(props);
  return {
    title: `AI Tools Directory · Page ${page}`,
    description: `Browse page ${page} of AI One Stop Shop for tools, pricing and verified dates.`,
    alternates: { canonical: '/tools/page/' + page },
  };
}

export default async function NumberedTools(props: Props) {
  const page = await pageNumber(props);
  return <CatalogListing numbered searchParams={Promise.resolve({ page })} />;
}
