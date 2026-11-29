// Workout photos: up to 10 per workout, scaled down and uploaded to the private
// workout-photos bucket. Friends always see them with the workout.
// Photos from before cropping was removed (2026-11-30) may still carry a crop rectangle
// (0..1 of the original) on their row; it is applied when drawing. New photos are uncropped.
// Reading needs a short-lived signed URL; storage RLS decides who can get one.
import { useQuery } from '@tanstack/react-query';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useSyncExternalStore } from 'react';
import { Image, Platform } from 'react-native';

import { authStorage } from './auth-storage';
import { getTable, uuid } from './data/store';
import { syncNow } from './data/sync';
import { queryClient } from './query';
import { supabase } from './supabase';

const BUCKET = 'workout-photos';
const URL_TTL_S = 60 * 60;
export const MAX_PHOTOS = 10;
/**
 * Longest side of an uploaded photo. Camera originals (e.g. 3000×4000) decode to ~48 MB
 * each on the phone and made the app use ~370 MB more memory; 1080 px (Instagram's size)
 * decodes to ~6 MB and saves as a ~40-80 KB JPEG.
 */
const MAX_SIDE = 1080;

export type Photo = {
  id: string;
  path: string;
  width: number;
  height: number;
  crop_x: number;
  crop_y: number;
  crop_w: number;
  crop_h: number;
};

/** Width ÷ height of the photo as cropped. */
export const croppedRatio = (p: Photo) => (p.width * p.crop_w) / (p.height * p.crop_h);

const photosKey = (workoutId: string) => ['photos', workoutId] as const;

export function useWorkoutPhotos(workoutId: string) {
  return useQuery({
    queryKey: photosKey(workoutId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('workout_photos')
        .select('id, path, width, height, crop_x, crop_y, crop_w, crop_h')
        .eq('workout_id', workoutId)
        .order('position')
        .order('created_at');
      if (error) throw error;
      return data as Photo[];
    },
  });
}

/** Everything that shows a workout's photos (feed, post, the summary) reloads. */
function refreshPhotos(workoutId: string) {
  void queryClient.invalidateQueries({ queryKey: photosKey(workoutId) });
  void queryClient.invalidateQueries({ queryKey: ['feed'] });
  void queryClient.invalidateQueries({ queryKey: ['post', workoutId] });
}

export type PhotoSource = 'camera' | 'library';
export type AddResult = { ok: true; ids: string[] } | { ok: false; reason: 'cancelled' | 'denied' | 'failed' | 'full' };

/**
 * Android may close EasyLift while the camera or gallery is open (common after a long
 * workout, when memory is short); the picked photo is then handed to the next launch.
 * So before opening the picker we note which workout it's for, and recoverPendingPhotos()
 * finishes the upload on the next launch.
 */
const PENDING_KEY = 'easylift:pending-photo';
type Pending = { workoutId: string; existing: number; at: number };

function setPending(p: Pending | null) {
  try {
    if (p) authStorage?.setItem(PENDING_KEY, JSON.stringify(p));
    else authStorage?.removeItem(PENDING_KEY);
  } catch {}
}

function readPending(): Pending | null {
  try {
    const raw = authStorage?.getItem(PENDING_KEY);
    return raw ? (JSON.parse(raw) as Pending) : null;
  } catch {
    return null;
  }
}

/** A recovered upload in progress (or failed), so that workout's photo strip can show it. */
type Recovered = { workoutId: string; status: 'uploading' | 'failed' } | null;
let recovered: Recovered = null;
const recoveredListeners = new Set<() => void>();
function setRecovered(r: Recovered) {
  recovered = r;
  recoveredListeners.forEach((l) => l());
}
function subscribeRecovered(l: () => void) {
  recoveredListeners.add(l);
  return () => {
    recoveredListeners.delete(l);
  };
}
export function useRecoveredUpload(workoutId: string): 'uploading' | 'failed' | null {
  const r = useSyncExternalStore(subscribeRecovered, () => recovered, () => recovered);
  return r?.workoutId === workoutId ? r.status : null;
}

/**
 * On launch: if Android closed the app while the picker was open, upload what was picked.
 * Returns the workout id (so the caller can reopen its summary), else null.
 */
export async function recoverPendingPhotos(): Promise<string | null> {
  const pending = readPending();
  if (!pending) return null;
  setPending(null);
  if (Platform.OS !== 'android' || Date.now() - pending.at > 24 * 60 * 60 * 1000) return null;
  const result = await ImagePicker.getPendingResultAsync().catch(() => null);
  if (!result || !('assets' in result) || result.canceled || !result.assets?.length) return null;
  if (!getTable('workouts').get(pending.workoutId)) return null;
  const { workoutId, existing } = pending;
  setRecovered({ workoutId, status: 'uploading' });
  void uploadAssets(workoutId, result.assets, existing).then((r) =>
    setRecovered(r.ok ? null : { workoutId, status: 'failed' }),
  );
  return workoutId;
}

/** Takes a photo, or picks one or more from the library, and uploads them. */
export async function addWorkoutPhotos(workoutId: string, source: PhotoSource, existing: number): Promise<AddResult> {
  if (!getTable('workouts').get(workoutId)) return { ok: false, reason: 'failed' };
  const room = MAX_PHOTOS - existing;
  if (room <= 0) return { ok: false, reason: 'full' };

  const perm =
    source === 'camera'
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) return { ok: false, reason: 'denied' };

  setPending({ workoutId, existing, at: Date.now() });
  let result: ImagePicker.ImagePickerResult;
  try {
    result =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            quality: 0.7,
            allowsMultipleSelection: true,
            selectionLimit: room,
            orderedSelection: true,
          });
  } finally {
    // Back in the app normally: nothing to recover on the next launch.
    setPending(null);
  }
  if (result.canceled || !result.assets.length) return { ok: false, reason: 'cancelled' };
  return uploadAssets(workoutId, result.assets, existing);
}

async function uploadAssets(workoutId: string, assets: ImagePicker.ImagePickerAsset[], existing: number): Promise<AddResult> {
  const workout = getTable('workouts').get(workoutId);
  if (!workout) return { ok: false, reason: 'failed' };
  const room = MAX_PHOTOS - existing;
  try {
    // The workout row must be on the server before photos can point at it.
    await syncNow();
    const ids: string[] = [];
    for (const [i, asset] of assets.slice(0, room).entries()) {
      const size = asset.width && asset.height ? { width: asset.width, height: asset.height } : await imageSize(asset.uri);
      const small = await shrink(asset.uri, size.width, size.height);
      const id = uuid();
      const path = `${workout.owner_id}/${workoutId}/${id}.jpg`;
      const body = await (await fetch(small.uri)).arrayBuffer();
      const up = await supabase.storage.from(BUCKET).upload(path, body, { contentType: 'image/jpeg' });
      if (up.error) throw up.error;
      const row = { id, workout_id: workoutId, path, position: existing + i, width: small.width, height: small.height };
      const ins = await supabase.from('workout_photos').insert(row as never);
      if (ins.error) {
        void supabase.storage.from(BUCKET).remove([path]);
        throw ins.error;
      }
      ids.push(id);
    }
    return { ok: true, ids };
  } catch (e) {
    if (__DEV__) console.log('[photo] upload failed:', e instanceof Error ? e.message : e);
    return { ok: false, reason: 'failed' };
  } finally {
    refreshPhotos(workoutId);
  }
}

/** Scales a photo down so its longest side is at most MAX_SIDE, as a JPEG. */
async function shrink(uri: string, width: number, height: number): Promise<{ uri: string; width: number; height: number }> {
  const ctx = ImageManipulator.manipulate(uri);
  if (Math.max(width, height) > MAX_SIDE) ctx.resize(width >= height ? { width: MAX_SIDE } : { height: MAX_SIDE });
  const image = await ctx.renderAsync();
  const out = await image.saveAsync({ compress: 0.82, format: SaveFormat.JPEG });
  return { uri: out.uri, width: out.width, height: out.height };
}

/** The picker can report 0×0; measure the file instead (falls back to square). */
function imageSize(uri: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve) =>
    Image.getSize(
      uri,
      (width, height) => resolve({ width: width || 1, height: height || 1 }),
      () => resolve({ width: 1, height: 1 }),
    ),
  );
}

export async function removeWorkoutPhoto(workoutId: string, photo: Photo) {
  const { error } = await supabase.from('workout_photos').delete().eq('id', photo.id);
  if (!error) void supabase.storage.from(BUCKET).remove([photo.path]);
  refreshPhotos(workoutId);
  if (error) throw error;
}

/** Signed URL for a photo path, cached for most of its lifetime. */
export function usePhotoUrl(path: string | null | undefined): string | null {
  const q = useQuery({
    queryKey: ['photo-url', path],
    enabled: !!path,
    staleTime: (URL_TTL_S - 300) * 1000,
    gcTime: (URL_TTL_S - 300) * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path!, URL_TTL_S);
      if (error) throw error;
      return data.signedUrl;
    },
  });
  return q.data ?? null;
}
