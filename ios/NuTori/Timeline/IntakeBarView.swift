import NuToriCore
import SwiftUI

struct IntakeBarView: View {
    let bar: DayIntake.Bar

    var body: some View {
        GeometryReader { geo in
            let barWidth = geo.size.width
            ZStack(alignment: .leading) {
                HStack(spacing: 0) {
                    ForEach(IntakeBarPart.all, id: \.self) { part in
                        Rectangle()
                            .fill(part.color)
                            .frame(width: width(of: part, in: bar.eaten, barWidth: barWidth))
                        DiagonalStripes()
                            .stroke(part.color, lineWidth: 3)
                            .frame(width: width(of: part, in: bar.added, barWidth: barWidth))
                            .clipped()
                    }
                }
                if let guideFraction = bar.guideFraction {
                    Rectangle()
                        .fill(Color.primary)
                        .frame(width: 2)
                        .offset(x: barWidth * CGFloat(guideFraction) - 1)
                        .transition(.opacity)
                }
            }
        }
        .frame(height: 12)
        .background(Color(.tertiarySystemFill))
        .clipShape(Capsule())
        .accessibilityHidden(true)
    }

    private func width(
        of part: IntakeBarPart, in fractions: DayIntake.WidthFractions?, barWidth: CGFloat
    ) -> CGFloat {
        guard let fractions else { return 0 }
        return barWidth * CGFloat(part.length(in: fractions))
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
