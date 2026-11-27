/** Run under Node 20+ on your own secured computer. Keys stay in environment.
 * Creates ONLY product-owned website and platform/account logo buckets.
 * Does not copy old files or provision pharmacy bill/backup/biometric buckets.
 */
const url = process.env.MEDICOLOCAL_HOST_URL;
const key = process.env.MEDICOLOCAL_HOST_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error('Set MEDICOLOCAL_HOST_URL and MEDICOLOCAL_HOST_SERVICE_ROLE_KEY in the environment.');
for (const id of ['medicolocal-website-assets', 'medicolocal-store-logos']) {
  const result = await fetch(new URL('/storage/v1/bucket', url), {
    method: 'POST', headers: { Authorization: `Bearer ${key}`, apikey: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, name: id, public: true, file_size_limit: 10485760,
      allowed_mime_types: ['image/webp', 'image/png', 'image/jpeg'] }),
  });
  if (!result.ok) {
    const body = await result.json();
    if (body.statusCode !== '409' && body.statusCode !== 409 && body.error !== 'Duplicate') {
      throw new Error(`Bucket creation failed (${result.status}) for ${id}.`);
    }
  }
  console.log(`Bucket ready: ${id}`);
}
