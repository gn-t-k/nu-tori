import NuToriCore
import SwiftUI
import WidgetKit

struct TodayCircularView: View {
    let day: TodayGlance.Day

    var body: some View {
        ZStack {
            AccessoryWidgetBackground()
            VStack(spacing: 1) {
                Text(signedNumber)
                    .font(.subheadline)
                    .fontWeight(.semibold)
                if let macros = day.macros {
                    ForEach(PFC.allCases, id: \.self) { pfc in
                        row(of: pfc, pfc.macro(in: macros))
                    }
                }
            }
            .monospacedDigit()
            .lineLimit(1)
            .minimumScaleFactor(0.6)
            .padding(.horizontal, 12)
            .padding(.vertical, 8)
        }
    }

    @Environment(\.widgetRenderingMode) private var renderingMode

    private var signedNumber: String {
        let isOver = day.remainingKilocalories.map { $0 < 0 } ?? false
        return (isOver ? "+" : "") + day.remainder.number
    }

    @ViewBuilder private func row(of pfc: PFC, _ macro: TodayGlance.Macro) -> some View {
        if let bar = macro.bar {
            HStack(spacing: 3) {
                Text(pfc.letter)
                    .font(.system(size: 10, weight: .semibold))
                    .frame(width: 8, alignment: .leading)
                IntakeBarView(bar, of: pfc, in: renderingMode, height: 6)
            }
            .frame(height: 11)
        } else {
            Text("\(pfc.letter) \(macro.figure.number) \(macro.figure.unit)")
                .font(.caption2)
        }
    }
}
