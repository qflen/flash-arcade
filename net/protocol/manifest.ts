export interface GameManifest {
  title: string;
  width: number;
  height: number;
  netcode: 'authoritative' | 'rollback';
}
