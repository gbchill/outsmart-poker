/** Bucket a 0–1 value onto the five-step green ramp (0 = empty). */
export const rampStep = (v: number) => (v <= 0 ? 0 : Math.min(5, Math.ceil(v * 5)))
