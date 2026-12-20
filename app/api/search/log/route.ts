// Retired endpoint. Older clients may still send beacons. Discard without reading.
export function POST() {
  return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
}
