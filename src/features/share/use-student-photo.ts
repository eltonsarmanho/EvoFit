import { useEffect, useRef, useState } from 'react';

import type { PhotoLook } from '@/features/share/components/art/photo/photo-art';
import {
  clampStamp,
  FRAMES,
  FRAMING,
  INKS,
  STAMPS,
  stampSpots,
  type Framing,
  type Photo,
  type PhotoStyle,
  type Point,
} from '@/features/share/domain/photo';
import type { ShareFormat } from '@/features/share/domain/share-data';
import { discardPhoto, pickPhoto, type PhotoSource } from '@/features/share/photo-source';

export type PhotoProblem = 'denied' | 'failed';

const START = { stamp: 0, ink: 0, frame: 0 };
const startSpots = () => ({ story: stampSpots('story')[0], feed: stampSpots('feed')[0] });

/**
 * The photo of the student and what was done to it, in memory only: the cached copy is removed when another one takes
 * its place, on "Remover foto" and when the screen is left (SHARE-39).
 */
export function useStudentPhoto(format: ShareFormat) {
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [framing, setFraming] = useState<Framing>(FRAMING);
  const [style, setStyle] = useState<PhotoStyle>('footer');
  const [choices, setChoices] = useState(START);
  const [spots, setSpots] = useState(startSpots);
  const [problem, setProblem] = useState<PhotoProblem | null>(null);
  const [picking, setPicking] = useState(false);
  const held = useRef<string | null>(null);
  const alive = useRef(true);

  const keep = (uri: string | null) => {
    if (held.current && held.current !== uri) discardPhoto(held.current);
    held.current = uri;
  };

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      if (held.current) discardPhoto(held.current);
    };
  }, []);

  const pick = async (source: PhotoSource) => {
    setPicking(true);
    setProblem(null);
    const result = await pickPhoto(source);
    // The screen was left while the camera was open.
    if (!alive.current) {
      if (result.kind === 'photo') discardPhoto(result.photo.uri);
      return;
    }
    if (result.kind === 'photo') {
      keep(result.photo.uri);
      setPhoto(result.photo);
      setFraming(FRAMING);
    } else if (result.kind !== 'canceled') setProblem(result.kind);
    setPicking(false);
  };

  const next = (key: keyof typeof START, length: number) => setChoices((now) => ({ ...now, [key]: (now[key] + 1) % length }));
  const look: PhotoLook = { ...choices, stampAt: spots[format] };
  const placeStamp = (to: (at: Point) => Point) => setSpots((now) => ({ ...now, [format]: clampStamp(format, to(now[format])) }));

  return {
    photo,
    framing,
    setFraming,
    style,
    setStyle,
    look,
    placeStamp,
    /** The next corner after the one the stamp is in, or the first when it was dragged elsewhere. */
    moveStamp: () => {
      const corners = stampSpots(format);
      const index = corners.findIndex((corner) => corner.x === look.stampAt.x && corner.y === look.stampAt.y);
      placeStamp(() => corners[(index + 1) % corners.length]);
    },
    nextStamp: () => next('stamp', STAMPS.length),
    nextInk: () => next('ink', INKS.length),
    nextFrame: () => next('frame', FRAMES.length),
    problem,
    picking,
    pick,
    remove: () => {
      keep(null);
      setPhoto(null);
      setProblem(null);
    },
    /** The picture could not be drawn: back to the start, saying so (SHARE-38). */
    fail: () => {
      keep(null);
      setPhoto(null);
      setProblem('failed');
    },
  };
}

export type StudentPhoto = ReturnType<typeof useStudentPhoto>;
