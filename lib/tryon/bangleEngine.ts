import type { NormalizedLandmark } from '@mediapipe/tasks-vision';
import type { BangleTransform } from './types';

export function computeBangleTransform(
  handLandmarks: NormalizedLandmark[],
  canvasWidth: number,
  canvasHeight: number,
): BangleTransform {
  if (!handLandmarks || handLandmarks.length < 21) {
    return { x: 0, y: 0, width: 0, rotation: 0, visible: false };
  }

  const wrist = handLandmarks[0];
  const thumbCmc = handLandmarks[1];
  const indexMcp = handLandmarks[5];
  const pinkyMcp = handLandmarks[17];
  const middleMcp = handLandmarks[9];

  // Bangle center: 20% up from wrist toward middle finger MCP (sits on wrist bone)
  const cx = (1 - (wrist.x + 0.20 * (middleMcp.x - wrist.x))) * canvasWidth;
  const cy = (wrist.y + 0.20 * (middleMcp.y - wrist.y)) * canvasHeight;

  // Width: thumb CMC to pinky MCP span * 1.5 (bangles are wider than the hand)
  const dx = (thumbCmc.x - pinkyMcp.x) * canvasWidth;
  const dy = (thumbCmc.y - pinkyMcp.y) * canvasHeight;
  const width = Math.sqrt(dx * dx + dy * dy) * 1.5;

  // Rotation: angle of index MCP → pinky MCP (wrist axis), mirrored
  const rotation = Math.atan2(
    (indexMcp.y - pinkyMcp.y) * canvasHeight,
    (pinkyMcp.x - indexMcp.x) * canvasWidth, // reversed X for mirror
  );

  const visible = width > 20;

  return { x: cx, y: cy, width, rotation, visible };
}
