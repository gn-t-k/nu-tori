import NuToriCore
import SwiftUI
import WidgetKit

struct TodayCircularView: View {
    let day: TodayGlance.Day

    var body: some View {
        ZStack {
            AccessoryWidgetBackground()
            if let macros = day.macros, let thirds = Third.all(of: macros) {
                ForEach(thirds, id: \.pfc) { third in
                    ThirdArc(third: third, lineWidth: 6)
                }
                thirdLetters
                kilocalories
            } else if let macros = day.macros {
                amounts(of: macros)
            } else {
                kilocalories
            }
        }
    }

    private var kilocalories: some View {
        VStack(spacing: 0) {
            if let lead = day.remainder.lead {
                Text(lead)
                    .font(.caption2)
                    .minimumScaleFactor(0.7)
            }
            Text(day.remainder.number)
                .font(.headline)
                .monospacedDigit()
                .minimumScaleFactor(0.4)
        }
        .lineLimit(1)
        .padding(.horizontal, 14)
    }

    private var thirdLetters: some View {
        GeometryReader { geo in
            let side = min(geo.size.width, geo.size.height)
            let radius = side / 2 - 4
            ForEach(Array(PFC.allCases.enumerated()), id: \.element) { index, pfc in
                let angle = Third.firstStart + .degrees(Double(index) * 120)
                Text(pfc.letter)
                    .font(.caption2)
                    .fontWeight(.semibold)
                    .minimumScaleFactor(0.7)
                    .position(
                        x: geo.size.width / 2 + radius * cos(angle.radians),
                        y: geo.size.height / 2 + radius * sin(angle.radians))
            }
        }
    }

    private func amounts(of macros: TodayGlance.Macros) -> some View {
        VStack(spacing: 0) {
            Text(day.remainder.number)
                .font(.caption)
                .fontWeight(.semibold)
            ForEach(PFC.allCases, id: \.self) { pfc in
                let figure = pfc.macro(in: macros).figure
                Text("\(pfc.letter) \(figure.number) \(pfc.nutrient.unit)")
                    .font(.caption2)
            }
        }
        .monospacedDigit()
        .lineLimit(1)
        .minimumScaleFactor(0.6)
        .padding(10)
    }
}

private struct Third {
    let pfc: PFC
    let index: Int
    let bar: TodayGlance.Bar

    static let firstStart = Angle.degrees(-150)

    static func all(of macros: TodayGlance.Macros) -> [Third]? {
        let thirds = PFC.allCases.enumerated().compactMap { index, pfc in
            pfc.macro(in: macros).bar.map { Third(pfc: pfc, index: index, bar: $0) }
        }
        return thirds.count == PFC.allCases.count ? thirds : nil
    }
}

private struct ThirdArc: View {
    let third: Third
    let lineWidth: CGFloat

    var body: some View {
        ZStack {
            arc(from: 0, to: 1)
                .opacity(0.3)
            if let guide = third.bar.guideFraction {
                arc(from: 0, to: guide - halfGap)
                arc(from: guide + halfGap, to: 1)
            } else {
                arc(from: 0, to: third.bar.eatenFraction)
            }
        }
        .rotationEffect(Third.firstStart)
        .padding(lineWidth / 2)
    }

    private let halfGap = 0.025

    private func arc(from start: Double, to end: Double) -> some View {
        let spaceForLetter = 0.09
        let length = 1 / 3 - spaceForLetter
        let origin = Double(third.index) / 3 + spaceForLetter / 2
        return Circle()
            .trim(
                from: origin + length * max(0, start), to: origin + length * min(1, max(start, end))
            )
            .stroke(.primary, style: StrokeStyle(lineWidth: lineWidth, lineCap: .butt))
    }
}
