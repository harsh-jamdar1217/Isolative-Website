import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Images, Upload } from 'lucide-react';
import { bucket, imageSource, managed } from '../data/entries';
import { apiCredentials, pcDemo } from '../data/staging';
import { ApiError, message } from './api';

declare const __CATALOG__: { url: string; key: string } | null;
declare const __SERVICE_IMAGES__: string[];
const maxSize = 8 * 1024 * 1024;

async function compress(file: File) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || !file.size || file.size > maxSize) {
    throw new ApiError('Select a JPEG, PNG or WebP image up to 8 MB.');
  }
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new ApiError('This file could not be read as an image.');
  });
  try {
    if (bitmap.width * bitmap.height > 32000000) throw new ApiError('Choose an image under 32 megapixels.');
    const scale = Math.min(1, 1920 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new ApiError('This browser could not prepare the image.');
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.85));
    if (!blob || blob.type !== 'image/webp' || blob.size > 2097152) {
      throw new ApiError('Choose a smaller image. The converted file must be WebP under 2 MB.');
    }
    return { blob, url: URL.createObjectURL(blob), size: canvas.width + ' × ' + canvas.height };
  } finally {
    bitmap.close();
  }
}
async function storage(token: string, route: string, body: Blob | string) {
  if (!managed || !__CATALOG__) throw new ApiError('Media uploads are disabled.');
  const response = await fetch(__CATALOG__.url + '/storage/v1/object/' + route, {
    method: 'POST',
    headers: {
      apikey: __CATALOG__.key,
      ...(pcDemo ? { 'X-Demo-Session': token } : { Authorization: 'Bearer ' + token }),
      'Content-Type': typeof body === 'string' ? 'application/json' : 'image/webp',
    },
    body,
    credentials: apiCredentials,
    redirect: 'error',
    cache: 'no-store',
    signal: AbortSignal.timeout(30000),
  });
  if (response.status === 401) window.dispatchEvent(new Event('staff-expired'));
  if (!response.ok) throw new ApiError('Media request failed. Verify access and try again.');
  return response.json();
}

interface Props {
  token: string;
  value: string;
  change: (s: string) => void;
  label: string;
  required?: boolean;
  name?: string;
  pending: (b: boolean) => void;
}
export function ImageField(
  { token, value, change, label, required = false, name = 'image_path', pending }: Props,
) {
  const [candidate, setCandidate] = useState<Awaited<ReturnType<typeof compress>>>();
  const [busy, working] = useState(false);
  const [error, fail] = useState('');
  const [notice, setNotice] = useState('');
  const [items, setItems] = useState<string[]>();
  const [more, setMore] = useState(false);
  const offset = useRef(0);
  useEffect(() => () => {
    if (candidate) URL.revokeObjectURL(candidate.url);
  }, [candidate]);
  function choose(path: string) {
    setCandidate(undefined);
    change(path);
    pending(false);
    fail('');
    setNotice('');
  }
  async function prepare(file: File) {
    working(true);
    pending(true);
    setItems(undefined);
    fail('');
    setNotice('');
    try {
      setCandidate(await compress(file));
    } catch (e) {
      fail(message(e));
      pending(false);
    } finally {
      working(false);
    }
  }
  async function upload() {
    if (!candidate) return;
    working(true);
    fail('');
    try {
      const path = 'media/' + crypto.randomUUID() + '.webp';
      await storage(token, bucket + '/' + path, candidate.blob);
      choose(path);
      setItems(undefined);
      setNotice('Image uploaded. Save the entry to use it.');
    } catch (e) {
      fail(message(e));
    } finally {
      working(false);
    }
  }
  async function library(append = false) {
    fail('');
    working(true);
    try {
      const start = append ? offset.current : 0;
      const batch: { name: string }[] = await storage(
        token,
        'list/' + bucket,
        JSON.stringify({
          prefix: 'media',
          limit: 24,
          offset: start,
          sortBy: { column: 'created_at', order: 'desc' },
        }),
      );
      const valid = batch.map((row) => 'media/' + row.name).filter((path) => imageSource(path));
      setItems([...(append && items ? items : []), ...valid]);
      setMore(batch.length === 24);
      offset.current = start + batch.length;
    } catch (e) {
      fail(message(e));
    } finally {
      working(false);
    }
  }
  return (
    <div className={managed ? 'staff-wide media-field' : ''}>
      <label>
        {label}
        <select
          name={name}
          value={value}
          required={required}
          disabled={busy || !!candidate}
          onChange={(e) => choose(e.target.value)}
        >
          <option value=''>{required ? 'Choose an image' : 'Use default'}</option>
          {value && !__SERVICE_IMAGES__.includes(value) && (
            <option value={value}>{value.startsWith('media/') ? 'Uploaded image' : value.split('/').pop()}</option>
          )}
          {__SERVICE_IMAGES__.map((path) => (
            <option key={path} value={path}>
              {path.split('/').pop()?.replace(/(_\d+)?\.webp$/, '').replaceAll('_', ' ')}
            </option>
          ))}
        </select>
      </label>
      {(candidate || imageSource(value)) && (
        <img className='media-preview' alt='Selected image preview' src={candidate?.url || imageSource(value)} />
      )}
      {managed && (
        <>
          {candidate
            ? (
              <div className='media-choice'>
                <p>{candidate.size} · {Math.ceil(candidate.blob.size / 1024)} KB · WebP</p>
                <p>
                  Anyone with the link can view this file, even on a draft. Upload only approved public images.
                </p>
                <button type='button' disabled={busy} className='staff-primary' onClick={upload}>
                  <Upload size={17} />Upload public image
                </button>
                <button type='button' disabled={busy} onClick={() => choose(value)}>Cancel upload</button>
              </div>
            )
            : (
              <>
                <div className='media-actions'>
                  <label>
                    <ImagePlus size={18} /> Choose file<input
                      type='file'
                      aria-label='Choose file'
                      disabled={busy}
                      accept='image/jpeg,image/png,image/webp'
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (file) void prepare(file);
                      }}
                    />
                  </label>
                  <button type='button' disabled={busy} onClick={() => items ? setItems(undefined) : library()}>
                    <Images size={18} />
                    {items ? 'Close library' : 'Browse uploads'}
                  </button>
                  <small>JPEG, PNG or WebP · Up to 8 MB</small>
                </div>
                {items && (
                  <div className='media-library'>
                    {!items.length && <p>No images uploaded yet.</p>}
                    {items.map((path, i) => (
                      <button
                        type='button'
                        disabled={busy}
                        key={path}
                        aria-pressed={value === path}
                        onClick={() => choose(path)}
                      >
                        <img src={imageSource(path)} alt={'Choose uploaded image ' + (i + 1)} loading='lazy' />
                      </button>
                    ))}
                    {more && (
                      <button type='button' disabled={busy} onClick={() => library(true)}>Load more</button>
                    )}
                  </div>
                )}
              </>
            )}
          {error && <p role='alert'>{error}</p>}
          {(notice || busy) && <p role='status'>{busy ? 'Working on images…' : notice}</p>}
        </>
      )}
    </div>
  );
}
