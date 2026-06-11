import type { UUID } from "./units";

export interface GeoPoint {
  latitude: number;
  longitude: number;
  elevationMeters?: number;
}

export interface CaptureArea {
  id: UUID;
  name: string;
  location: GeoPoint;
  areaSquareMeters?: number;
  notes?: string;
}
