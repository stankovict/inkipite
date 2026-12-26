import { Component } from '@angular/core';

interface Mote {
  x: number;
  y: number;
  size: number;
  duration: number;
  delay: number;
}

/** dust drifting in the candlelight; fixed values so it looks the same every time */
const MOTES: Mote[] = [
  { x: 22, y: 30, size: 3, duration: 14, delay: 0 },
  { x: 31, y: 58, size: 2, duration: 18, delay: -6 },
  { x: 17, y: 72, size: 4, duration: 22, delay: -11 },
  { x: 38, y: 22, size: 2, duration: 16, delay: -3 },
  { x: 27, y: 44, size: 3, duration: 20, delay: -14 },
  { x: 70, y: 35, size: 2, duration: 19, delay: -8 },
  { x: 78, y: 64, size: 3, duration: 24, delay: -17 },
  { x: 12, y: 50, size: 2, duration: 17, delay: -5 },
];

/** warm, slightly flickering light with dust drifting through it */
@Component({
  selector: 'app-candle-light',
  templateUrl: './candle-light.html',
  styleUrl: './candle-light.css',
})
export class CandleLight {
  protected readonly motes = MOTES;
}
