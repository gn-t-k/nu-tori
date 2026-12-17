import NuToriCore
import SwiftUI

struct RingChangeEmphasis: ViewModifier {
    let arcs: DayRing.Arcs?

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func body(content: Content) -> some View {
        if reduceMotion {
            content
        } else {
            content
                .keyframeAnimator(initialValue: 1.0, trigger: arcs) { view, scale in
                    view.scaleEffect(scale)
                } keyframes: { _ in
                    SpringKeyframe(1.25, duration: 0.18, spring: .smooth)
                    SpringKeyframe(1.0, duration: 0.4, spring: .smooth)
                }
        }
    }
}
