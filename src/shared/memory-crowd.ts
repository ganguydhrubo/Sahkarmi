/** Why coworkers wait when the PC is full: which other programs hold the memory (A16 point 13). */
export interface MemoryCrowd {
  /** Share of the PC's memory in use, in percent. */
  usedPercent: number;
  /** The largest other programs, each as one sum of all its processes. */
  programs: { name: string; mb: number }[];
  /** How many waiting coworkers fit once the largest of them is closed. */
  couldStart: number;
}
