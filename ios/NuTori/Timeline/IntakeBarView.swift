import NuToriCore
import SwiftUI

struct IntakeBarView: View {
    struct Segment: Hashable {
        let color: Color
        let eatenFraction: Double
        let addedFraction: Double
    }

    let segments: [Segment]
    let guideFraction: Double?
    let height: CGFloat

    var body: some View {
        GeometryReader { geo in
            let barWidth = geo.size.width
            ZStack(alignment: .leading) {
                HStack(spacing: 0) {
                    ForEach(segments, id: \.color) { segment in
                        Rectangle()
                            .fill(segment.color)
                            .frame(width: barWidth * CGFloat(segment.eatenFraction))
                        DiagonalStripes()
                            .stroke(segment.color, lineWidth: 3)
                            .frame(width: barWidth * CGFloat(segment.addedFraction))
                            .clipped()
                    }
                }
                if let guideFraction {
                    Rectangle()
                        .fill(Color(.label))
                        .frame(width: 2)
                        .offset(x: barWidth * CGFloat(guideFraction) - 1)
                        .transition(.opacity)
                }
            }
        }
        .frame(height: height)
        .background(Color(.tertiarySystemFill))
        .clipShape(Capsule())
        .accessibilityHidden(true)
    }
}

extension IntakeBarView {
    init(day bar: DayIntake.Bar) {
        self.init(
            segments: PFC.allCases.map {
                Segment(
                    color: $0.color, eatenFraction: bar.eaten.map($0.length(in:)) ?? 0,
                    addedFraction: 0)
            } + [
                Segment(
                    color: Color(.systemGray), eatenFraction: bar.eaten?.unknown ?? 0,
                    addedFraction: 0)
            ],
            guideFraction: bar.guideFraction, height: 12)
    }

    init(_ macro: DayIntake.Macro, of pfc: PFC) {
        self.init(
            segments: [
                Segment(
                    color: pfc.color, eatenFraction: macro.eatenFraction,
                    addedFraction: macro.addedFraction)
            ],
            guideFraction: macro.guideFraction, height: 8)
    }
}

nonisolated private struct DiagonalStripes: Shape {
    func path(in rect: CGRect) -> Path {
        var path = Path()
        for x in stride(from: rect.minX - rect.height, to: rect.maxX, by: 6) {
            path.move(to: CGPoint(x: x, y: rect.maxY))
            path.addLine(to: CGPoint(x: x + rect.height, y: rect.minY))
        }
        return path
    }
}
