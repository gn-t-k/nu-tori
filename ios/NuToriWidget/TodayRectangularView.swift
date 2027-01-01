import NuToriCore
import SwiftUI
import WidgetKit

struct TodayRectangularView: View {
    let day: TodayGlance.Day

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            remainder
                .font(.footnote)
            if let macros = day.macros {
                HStack(spacing: 8) {
                    ForEach(PFC.allCases, id: \.self) { pfc in
                        let macro = pfc.macro(in: macros)
                        VStack(alignment: .leading, spacing: 2) {
                            if let bar = macro.bar {
                                IntakeBarView(bar, of: pfc, in: renderingMode)
                            }
                            text(of: pfc, macro)
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                    }
                }
                .font(.caption)
            }
        }
        .monospacedDigit()
        .lineLimit(1)
        .minimumScaleFactor(0.7)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }

    @Environment(\.widgetRenderingMode) private var renderingMode

    private var remainder: Text {
        let lead = day.remainder.lead.map { "\($0) " } ?? ""
        let number = Text(day.remainder.number).font(.headline).fontWeight(.semibold)
        return Text("\(lead)\(number) \(day.remainder.unit)")
    }

    private func text(of pfc: PFC, _ macro: TodayGlance.Macro) -> Text {
        let sign = macro.bar?.exceedsGuide == true ? "+" : ""
        let unit = macro.bar == nil ? " \(pfc.nutrient.unit)" : ""
        return Text(
            "\(pfc.letter) \(Text(sign + macro.figure.number + unit).fontWeight(.semibold))")
    }
}
