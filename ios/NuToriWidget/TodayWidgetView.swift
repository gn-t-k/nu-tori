import AppIntents
import NuToriCore
import SwiftUI
import WidgetKit

struct TodayWidgetView: View {
    let day: TodayGlance.Day

    var body: some View {
        content
            .dynamicTypeSize(...DynamicTypeSize.xLarge)
            .containerBackground(for: .widget) {
                Color(.systemIndigo).opacity(OwnRecordCard.tintOpacity)
                    .background(Color(.secondarySystemGroupedBackground))
            }
            .widgetURL(URL(string: "nu-tori://today"))
    }

    @Environment(\.widgetFamily) private var family
    @Environment(\.widgetContentMargins) private var margins
    @Environment(\.widgetRenderingMode) private var renderingMode
    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.showsWidgetContainerBackground) private var showsContainerBackground

    @ViewBuilder private var content: some View {
        switch family {
        case .accessoryCircular:
            glance { TodayCircularView(day: day) }
        case .accessoryRectangular:
            glance { TodayRectangularView(day: day) }
        case .systemMedium:
            card {
                glance {
                    HStack(spacing: 8) {
                        figureText(day.remainder, lead: day.remainder.lead, numberFont: .title2)
                        Spacer(minLength: 0)
                        weightNotice
                        gull
                    }
                }
            } figures: {
                VStack(spacing: 0) {
                    macroColumns
                        .accessibilityHidden(true)
                    Spacer(minLength: 4)
                    HStack(spacing: 12) {
                        startButton(StartCameraIntent(), isMain: true) {
                            Label("撮る", image: "MealPhotoSymbol")
                        }
                        startButton(StartWeightEntryIntent(), isMain: false) {
                            Label("体重", image: "WeightScaleSymbol")
                        }
                    }
                }
            }
        case .systemSmall:
            small
        // swiftlint:disable:next no_default_in_switch - WidgetFamily は WidgetKit の型で、置けない大きさも case に並ぶ
        default:
            small
        }
    }

    private var small: some View {
        glance {
            card {
                VStack(alignment: .leading, spacing: 0) {
                    HStack(spacing: 4) {
                        Text(day.remainder.lead ?? " ")
                            .font(.footnote)
                        Spacer(minLength: 0)
                        if day.hasWeightRecord { gull } else { weightNotice }
                    }
                    figureText(day.remainder, lead: nil, numberFont: .title)
                }
            } figures: {
                macroRows
                    .frame(maxHeight: .infinity)
            }
        }
    }

    private func card(
        @ViewBuilder header: () -> some View, @ViewBuilder figures: () -> some View
    ) -> some View {
        VStack(spacing: 0) {
            header()
                .foregroundStyle(isPainted ? Color.white : Color.primary)
                .padding(.horizontal, margins.leading)
                .padding(.top, 10)
                .padding(.bottom, 6)
                .frame(maxWidth: .infinity)
                .background(isPainted ? Color(.systemIndigo) : .clear)
            figures()
                .padding(.horizontal, margins.leading)
                .padding(.top, 6)
                .padding(.bottom, 12)
                .frame(maxHeight: .infinity)
        }
    }

    private var isPainted: Bool {
        renderingMode == .fullColor && showsContainerBackground
    }

    private func figureText(
        _ figure: EatenAgainstGuide.Remainder, lead: String?, numberFont: Font
    ) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: 4) {
            if let lead {
                Text(lead)
            }
            Text(figure.number)
                .font(numberFont)
                .fontWeight(.semibold)
                .monospacedDigit()
            Text(figure.unit)
        }
        .font(.subheadline)
        .lineLimit(1)
        .minimumScaleFactor(0.7)
    }

    @ViewBuilder private var weightNotice: some View {
        if !day.hasWeightRecord {
            Label("未記録", image: "WeightScaleSymbol")
                .labelStyle(TightLabelStyle())
                .font(.caption2)
                .lineLimit(1)
        }
    }

    private var gull: some View {
        let visibleSize = CGSize(width: 30, height: 9)
        let canvasSide: CGFloat = 38
        return Image("AppMark")
            .resizable()
            .scaledToFit()
            .frame(width: canvasSide, height: canvasSide)
            .frame(width: visibleSize.width, height: visibleSize.height)
    }

    @ViewBuilder private var macroRows: some View {
        if let macros = day.macros {
            ViewThatFits(in: .horizontal) {
                macroRows(of: macros, maxBarWidth: .infinity)
                macroRows(of: macros, maxBarWidth: 28)
            }
            .font(.caption)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    private func macroRows(of macros: TodayGlance.Macros, maxBarWidth: CGFloat) -> some View {
        Grid(alignment: .leading, horizontalSpacing: 6, verticalSpacing: 3) {
            ForEach(PFC.allCases, id: \.self) { pfc in
                let macro = pfc.macro(in: macros)
                GridRow {
                    Text(pfc.letter)
                        .fontWeight(.semibold)
                    if let bar = macro.bar {
                        IntakeBarView(bar, of: pfc, in: renderingMode)
                            .frame(minWidth: 28, maxWidth: maxBarWidth)
                    }
                    macroText(macro.figure, after: nil)
                        .layoutPriority(maxBarWidth == .infinity ? 1 : 0)
                        .gridColumnAlignment(macro.bar == nil ? .leading : .trailing)
                }
            }
        }
    }

    @ViewBuilder private var macroColumns: some View {
        if let macros = day.macros {
            HStack(spacing: 12) {
                ForEach(PFC.allCases, id: \.self) { pfc in
                    let macro = pfc.macro(in: macros)
                    VStack(alignment: .leading, spacing: 2) {
                        macroText(macro.figure, after: pfc.letter)
                        if let bar = macro.bar {
                            IntakeBarView(bar, of: pfc, in: renderingMode)
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
            }
            .font(.footnote)
        }
    }

    private func macroText(_ figure: EatenAgainstGuide.Remainder, after letter: String?)
        -> some View
    {
        let number = Text(figure.number)
            .fontWeight(.semibold)
            .foregroundStyle(Color.primary)
        let words = [letter, figure.lead].compactMap(\.self).map { "\($0) " }.joined()
        return Text("\(words)\(number) \(figure.unit)")
            .foregroundStyle(.secondary)
            .monospacedDigit()
            .lineLimit(1)
            .minimumScaleFactor(0.7)
    }

    private func startButton<I: AppIntent>(
        _ intent: I, isMain: Bool, @ViewBuilder label: () -> some View
    ) -> some View {
        let isFilled = isMain && renderingMode == .fullColor
        let isOnLightCard = renderingMode == .fullColor && colorScheme == .light
        let plainGround =
            isOnLightCard ? Color(.secondarySystemGroupedBackground) : Color(.systemFill)
        return Button(intent: intent) {
            label()
                .font(.headline)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
                .frame(maxWidth: .infinity, minHeight: 44)
                .foregroundStyle(isOnLightCard && !isMain ? Color(.systemIndigo) : .white)
                .background(
                    isFilled ? Color(.systemIndigo) : plainGround, in: Capsule())
        }
        .buttonStyle(.plain)
    }

    private func glance(@ViewBuilder _ content: () -> some View) -> some View {
        content()
            .accessibilityElement(children: .ignore)
            .accessibilityLabel("今日の残り")
            .accessibilityValue(accessibilityValue)
    }

    private var accessibilityValue: String {
        let macros = day.macros.map { macros in
            PFC.allCases.map { "\($0.name) \($0.macro(in: macros).figure.text)" }
        }
        return
            ([day.remainder.text] + (macros ?? []) + [
                day.hasWeightRecord ? "体重の記録あり" : "体重の記録なし"
            ]).joined(separator: "、")
    }
}

extension EatenAgainstGuide.Remainder {
    var numberWithoutLead: Text {
        switch standing {
        case .met: Text("\(Image(systemName: "checkmark"))\(number)")
        case .over: Text("+\(number)")
        case .below, nil: Text(number)
        }
    }
}

extension IntakeBarView {
    init(
        _ bar: TodayGlance.Bar, of pfc: PFC, in renderingMode: WidgetRenderingMode,
        height: CGFloat = 8
    ) {
        self.init(
            segments: [
                Segment(
                    color: renderingMode == .fullColor ? pfc.color : .primary,
                    eatenFraction: bar.eatenFraction, addedFraction: 0)
            ],
            guideFraction: bar.guideFraction, height: height,
            guideMark: renderingMode == .fullColor ? .line : .gap)
    }
}

private struct TightLabelStyle: LabelStyle {
    func makeBody(configuration: Configuration) -> some View {
        HStack(spacing: 2) {
            configuration.icon
            configuration.title
        }
    }
}
