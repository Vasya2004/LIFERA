'use client';

/**
 * User-controlled images may use short-lived Supabase signed URLs or arbitrary
 * external URLs. Keep them out of the Next image optimizer cache and let the
 * existing card/container styles own sizing and cropping.
 */
export default function UserMediaImage({ alt = '', loading = 'lazy', ...props }) {
  // A native image is intentional here: signed URLs expire independently of Next's cache.
  // eslint-disable-next-line @next/next/no-img-element
  return <img alt={alt} loading={loading} decoding="async" {...props} />;
}
