import NuToriCore
import SwiftUI

struct IntakeBarView: View {
    let bar: DayIntake.Bar

    var body: some View {
        GeometryReader { geo in
            let barWidth = geo.size.width
            ZStack(alignment: .leading) {
                HStack(spacing: 0) {
                    ForEach(PFC.allCases, id: \.self) { pfc in
                        Rectangle()
                            .fill(pfc.color)
                            .frame(width: width(of: pfc, in: bar.eaten, barWidth: barWidth))
                    }
                    ForEach(PFC.allCases, id: \.self) { pfc in
                        DiagonalStripes()
                            .stroke(pfc.color, lineWidth: 3)
                            .frame(width: width(of: pfc, in: bar.added, barWidth: barWidth))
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

    private func width(of pfc: PFC, in fractions: DayIntake.WidthFractions?, barWidth: CGFloat)
        -> CGFloat
    {
        guard let fractions else { return 0 }
        return barWidth * CGFloat(pfc.length(in: fractions))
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
