import NuToriCore
import SwiftUI
import WidgetKit

struct TodayCircularView: View {
    let day: TodayGlance.Day

    var body: some View {
        AccessoryWidgetBackground()
            .overlay {
                VStack(spacing: 0) {
                    Text(signedNumber)
                        .font(.footnote)
                        .fontWeight(.semibold)
                    if let macros = day.macros {
                        ForEach(PFC.allCases, id: \.self) { pfc in
                            row(of: pfc, pfc.macro(in: macros))
                        }
                    }
                }
                .monospacedDigit()
                .lineLimit(1)
                .minimumScaleFactor(0.5)
                .padding(.horizontal, 11)
                .padding(.top, 2)
                .padding(.bottom, 4)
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
            .frame(height: 10)
        } else {
            Text("\(pfc.letter) \(macro.figure.number) \(pfc.nutrient.unit)")
                .font(.system(size: 10))
                .frame(height: 11)
        }
    }
}
