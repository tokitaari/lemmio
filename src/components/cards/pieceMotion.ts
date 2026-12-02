import type { PieceMotion } from '../../cards'
import { ENTER } from '../../motion'
import { SHAPE_UNIT, shapeToView } from '../../shapes'

/**
 * Keyframes from the place of a piece in the frame before to its place now
 * (convention of src/motion: the last keyframe is the resting style). A turn
 * about M is written as translate · rotate · translate, so it turns about M
 * on the way and not about the origin. Shared by DecomposeView and
 * TearCornersView, whose pieces are drawn with `shapeToView`.
 */
export function pieceKeyframes(motion: PieceMotion): Keyframe[] {
  switch (motion.kind) {
    case 'appear':
      return [...ENTER.fade]
    case 'translate': {
      const x = motion.by[0] * SHAPE_UNIT
      const y = -motion.by[1] * SHAPE_UNIT
      return [{ transform: `translate(${-x}px, ${-y}px)` }, { transform: 'none' }]
    }
    case 'rotate': {
      const m = shapeToView(motion.about)
      const around = (deg: number) => `translate(${m.x}px, ${m.y}px) rotate(${deg}deg) translate(${-m.x}px, ${-m.y}px)`
      return [{ transform: around(-180) }, { transform: around(0) }]
    }
  }
}
