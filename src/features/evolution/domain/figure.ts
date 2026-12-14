/**
 * The geometry of the body figure (BFIG-02). An illustration drawn from the measurement, not a scan: the width
 * follows the BMI, the waist and the fat layer follow the body fat, the muscle shapes follow the skeletal muscle.
 * Everything is in the units of `VIEW`.
 */
export const VIEW = { width: 200, height: 440, center: 100 } as const;
/** Top of the head and sole of the feet: the water level is measured between them. */
export const BODY_TOP = 10;
export const BODY_BOTTOM = 424;

export type FigureSex = 'M' | 'F' | null;

export type FigureShape = {
  sex: FigureSex;
  /** Torso and hips, 1 at a BMI of 22. */
  width: number;
  /** Extra of the waist over `width`, from the body fat. */
  waist: number;
  /** Arms and legs, which widen less than the torso. */
  limb: number;
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** A missing value leaves that dimension neutral: nothing is guessed. */
export function figureShape(sex: FigureSex, bmi: number | null, bodyFat: number | null): FigureShape {
  const extra = bmi === null ? 0 : bmi - 22;
  const usual = sex === 'F' ? 26 : 16;
  return {
    sex,
    width: clamp(1 + extra * 0.028, 0.86, 1.45),
    waist: bodyFat === null ? 1 : clamp(1 + (bodyFat - usual) * 0.012, 0.92, 1.3),
    limb: clamp(1 + extra * 0.018, 0.9, 1.3),
  };
}

type Point = readonly [number, number];

const round = (value: number) => Math.round(value * 10) / 10;

/** A closed curve through the points (Catmull-Rom written as cubic Béziers). */
export function smoothPath(points: readonly Point[]): string {
  const at = (i: number) => points[(i + points.length) % points.length];
  let path = `M ${round(points[0][0])} ${round(points[0][1])}`;
  for (let i = 0; i < points.length; i += 1) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    path += ` C ${round(c1[0])} ${round(c1[1])} ${round(c2[0])} ${round(c2[1])} ${round(p2[0])} ${round(p2[1])}`;
  }
  return `${path} Z`;
}

/** Half widths of the torso from the shoulders to the hips. */
export function torsoWidths(shape: FigureShape) {
  const female = shape.sex === 'F';
  const male = shape.sex === 'M';
  const w = shape.width;
  return {
    neck: male ? 11 : female ? 9 : 10,
    shoulder: (male ? 47 : female ? 41 : 44) * (1 + (w - 1) * 0.5),
    chest: (male ? 34 : female ? 30 : 32) * w,
    waist: (male ? 27 : female ? 23 : 25) * w * shape.waist,
    hip: (male ? 31 : female ? 38 : 34) * w,
  };
}

/** Half widths and centre lines of one arm and one leg, as distances from the middle of the body. */
function limbs(shape: FigureShape) {
  const t = torsoWidths(shape);
  const upper = 10 * shape.limb;
  const fore = 7.8 * shape.limb;
  const wrist = 4.8 * shape.limb;
  // The arm hangs clear of the waist and of the hips, however wide they are.
  const shoulderX = t.shoulder - upper;
  const elbowX = Math.max(t.waist + fore + 9, t.shoulder + 1);
  const wristX = Math.max(t.hip + wrist + 11, elbowX + 6);
  return {
    upper,
    fore,
    wrist,
    shoulderX,
    elbowX,
    wristX,
    legX: t.hip * 0.5,
    thigh: 17 * shape.limb,
    knee: 10 * shape.limb,
    calf: 12 * shape.limb,
    ankle: 6.2 * shape.limb,
  };
}

const mirror = (right: readonly Point[]): Point[] =>
  right.map(([x, y]) => [2 * VIEW.center - x, y] as const).reverse();

/** Points given as distances from the middle of the body, turned into the right side of the drawing. */
const rightSide = (points: readonly Point[]): Point[] => points.map(([x, y]) => [VIEW.center + x, y] as const);

/**
 * The outline of the body as one path (neck, arms, trunk and legs, so no seam shows where they meet) and the head.
 * `inset` shrinks it, which draws the lean body inside the fat layer: all of it on the trunk, half on the limbs.
 */
export function bodyPaths(shape: FigureShape, inset = 0) {
  const t = torsoWidths(shape);
  const a = limbs(shape);
  const i = inset;
  const j = inset * 0.5;
  const armMiddle = (a.shoulderX + a.elbowX) / 2;
  const forearm = a.elbowX + (a.wristX - a.elbowX) * 0.4;
  const chest = t.chest - i;
  const armpit: Point = [chest - 1, 112 + i];
  const thighInner = Math.max(1.5, a.legX - a.thigh) + j;

  const side = rightSide([
    [t.neck - j * 0.3, 54],
    [t.neck - j * 0.3, 65],
    [t.neck + 3 - j, 72 + j],
    [t.neck + 13 - j, 78 + j],
    [t.shoulder - 9 - j, 83 + j],
    [t.shoulder - j, 96 + j],
    [armMiddle + a.upper + 0.5 - j, 126],
    [a.elbowX + a.fore - j, 166],
    [forearm + a.fore - j, 188],
    [a.wristX + a.wrist - j, 228],
    [a.wristX + a.wrist + 2.5 - j, 245],
    [a.wristX + 1, 263 - j],
    [a.wristX - a.wrist - 2 + j, 247],
    [Math.max(t.hip + 5, a.wristX - a.wrist) + j, 228],
    [Math.max(t.waist + 6, forearm - a.fore) + j, 190],
    [Math.max(t.waist + 6, a.elbowX - a.fore) + j, 166],
    [Math.max(t.chest + 2, armMiddle - a.upper * 0.7) + j, 136],
    armpit,
    armpit,
    [chest, 130],
    [t.waist - i, 176],
    [t.hip - i, 214],
    [a.legX + a.thigh - j, 246],
    [a.legX + a.knee - j, 316],
    [a.legX + a.calf - j, 346],
    [a.legX + a.ankle - j, 402],
    [a.legX + a.ankle + 6 - j, 419 - j],
    [a.legX + a.ankle + 2 - j, 425 - j],
    [a.legX - a.ankle + j, 425 - j],
    [a.legX - a.ankle + j, 402],
    [a.legX - a.calf * 0.8 + j, 346],
    [a.legX - a.knee * 0.85 + j, 316],
    [thighInner, 256],
  ]);
  const middle: Point = [VIEW.center, 234 - j];

  return {
    head: { cx: VIEW.center, cy: 36, rx: 19 - Math.min(i, 2.5), ry: 25 - Math.min(i, 2.5) },
    body: smoothPath([...side, middle, ...mirror(side)]),
    /** Where the organs sit, for the visceral fat. */
    belly: { cx: VIEW.center, cy: 164 },
  };
}

/**
 * The muscle shapes, the same on both sides: the app records one value for the whole body, none per limb.
 * `size` is 1 at the middle of the usual band and changes how wide each muscle is drawn.
 */
export function muscleShapes(shape: FigureShape, size: number): string[] {
  const t = torsoWidths(shape);
  const a = limbs(shape);
  const s = clamp(size, 0.7, 1.3);
  const arm = shape.limb;
  const upperArm = (a.shoulderX + a.elbowX) / 2;
  const foreArm = a.elbowX + (a.wristX - a.elbowX) * 0.45;
  const leg = a.legX;
  /** A block of the abdomen. */
  const block = (y: number): Point[] => [
    [2, y - 5],
    [7, y - 6],
    [11, y - 4],
    [11, y + 4],
    [7, y + 6],
    [2, y + 5],
  ];

  const right: Point[][] = [
    // trapezius and shoulder
    [[t.neck - 1, 68], [t.neck + 14, 80], [t.neck + 2, 84]],
    [[t.shoulder - 13, 85], [t.shoulder - 5, 89], [t.shoulder - 3, 101], [t.shoulder - 6, 115], [t.shoulder - 13, 101]],
    // chest and abdomen
    [[2, 92], [t.chest * 0.5, 87], [t.chest * 0.88, 97], [t.chest * 0.74, 114], [t.chest * 0.35, 120], [2, 116]],
    block(132),
    block(147),
    block(162),
    [[2, 173], [10, 173], [7, 194], [2, 200]],
    [[t.waist * 0.62, 132], [t.waist * 0.86, 144], [t.waist * 0.8, 180], [t.waist * 0.6, 168]],
    // arm and forearm
    [[upperArm - 2 * arm, 116], [upperArm + 5 * arm, 130], [upperArm + 4 * arm, 152], [upperArm - 3 * arm, 136]],
    [[foreArm - 3 * arm, 171], [foreArm + 4 * arm, 184], [foreArm + 4 * arm, 208], [foreArm + 1 * arm, 214], [foreArm - 3 * arm, 190]],
    // thigh and calf
    [[leg - 1, 232], [leg + 10, 246], [leg + 10, 280], [leg + 4, 306], [leg - 4, 298], [leg - 8, 268], [leg - 8, 244]],
    [[leg, 326], [leg + 8, 342], [leg + 5, 368], [leg + 1, 386], [leg - 3, 366], [leg - 6, 342]],
  ];

  return right.flatMap((points) => {
    const centre = points.reduce((sum, [x]) => sum + x, 0) / points.length;
    const sized = rightSide(points.map(([x, y]) => [centre + (x - centre) * s, y] as const));
    return [smoothPath(sized), smoothPath(mirror(sized))];
  });
}

/** The height where the water fill starts, for a share of 0 to 100. */
export function waterLevel(percentage: number): number {
  return BODY_BOTTOM - ((BODY_BOTTOM - BODY_TOP) * clamp(percentage, 0, 100)) / 100;
}
