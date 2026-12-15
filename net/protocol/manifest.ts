export interface GameManifest {
  title: string;
  width: number;
  height: number;
  netcode: 'authoritative' | 'rollback';
  /** Draw at an integer multiple of the stage size with nearest-neighbour pixels. */
  pixelArt?: boolean;
}
