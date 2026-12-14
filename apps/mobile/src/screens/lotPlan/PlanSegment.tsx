import { StyleSheet, View } from 'react-native';
import type { PlanePoint } from '../../lotMaps/geoProjection';

interface PlanSegmentProps {
  readonly from: PlanePoint;
  readonly to: PlanePoint;
  readonly scale: number;
  readonly thickness: number;
  readonly color: string;
}

// A straight stroke between two plan points, in points on screen: a bar turned to the segment's angle about its centre.
export function PlanSegment({ from, to, scale, thickness, color }: PlanSegmentProps) {
  const length = Math.hypot(to.x - from.x, to.y - from.y) * scale + thickness;
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const centerX = ((from.x + to.x) / 2) * scale;
  const centerY = ((from.y + to.y) / 2) * scale;
  const position = { left: centerX - length / 2, top: centerY - thickness / 2, width: length, height: thickness };
  return <View style={[styles.bar, position, { backgroundColor: color, borderRadius: thickness / 2, transform: [{ rotate: `${angle}rad` }] }]} />;
}

const styles = StyleSheet.create({ bar: { position: 'absolute' } });
